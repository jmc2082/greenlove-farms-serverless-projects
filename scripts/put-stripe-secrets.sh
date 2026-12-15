#!/usr/bin/env bash
# Copy Stripe keys from .env into SSM, where the checkout stack reads them:
#   STRIPE_<ENV>_SECRET_KEY     → /greenlove/<env>/stripe-secret-key
#   STRIPE_<ENV>_WEBHOOK_SECRET → /greenlove/<env>/stripe-webhook-secret   (skipped while blank)
# then restarts the checkout and orders functions so they pick the new keys up right away.
#
#   ./scripts/put-stripe-secrets.sh dev
#   ./scripts/put-stripe-secrets.sh prod     # asks you to type "prod" first
#
# Values are never printed. Stored as SecureString. AWS profile: $AWS_PROFILE if set, otherwise jmplutouser2.
set -euo pipefail

ENV="${1:-}"
if [[ "$ENV" != "dev" && "$ENV" != "prod" ]]; then
  echo "usage: $0 dev|prod" >&2
  exit 1
fi
if [[ "$ENV" == "prod" ]]; then
  read -r -p "This writes the LIVE Stripe keys to prod SSM. Type 'prod' to continue: " answer
  [[ "$answer" == "prod" ]] || { echo "Cancelled." >&2; exit 1; }
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROFILE="${AWS_PROFILE:-jmplutouser2}"
UPPER="$(echo "$ENV" | tr '[:lower:]' '[:upper:]')"

# Read one key from .env without sourcing it.
env_value() {
  { grep -E "^\s*$1=" "$ROOT/.env" || true; } | tail -1 | cut -d= -f2- | sed -E 's/^["'\'']|["'\'']\s*$//g' | tr -d '\r'
}

put() {
  local name="$1" value="$2" expect="$3"
  if [[ -z "$value" ]]; then
    echo "skip   $name (blank in .env)"
    return
  fi
  # $expect may list several allowed prefixes separated by "|", e.g. "sk_live_|rk_live_".
  local ok=0 prefix
  IFS='|' read -ra prefixes <<<"$expect"
  for prefix in "${prefixes[@]}"; do [[ "$value" == "$prefix"* ]] && ok=1; done
  if [[ $ok -eq 0 ]]; then
    echo "error  $name: value should start with ${expect//|/ or }" >&2
    exit 1
  fi
  aws ssm put-parameter --name "$name" --type SecureString --value "$value" --overwrite \
    --profile "$PROFILE" --region us-east-2 --query Version --output text >/dev/null
  echo "saved  $name"
}

# Standard (sk_) and restricted (rk_) secret keys both work; we use restricted keys
# ("Full access—except sensitive operations").
if [[ "$ENV" == "dev" ]]; then KEY_PREFIX="sk_test_|rk_test_"; else KEY_PREFIX="sk_live_|rk_live_"; fi
put "/greenlove/$ENV/stripe-secret-key" "$(env_value "STRIPE_${UPPER}_SECRET_KEY")" "$KEY_PREFIX"
put "/greenlove/$ENV/stripe-webhook-secret" "$(env_value "STRIPE_${UPPER}_WEBHOOK_SECRET")" whsec_

# Functions keep the keys they loaded until they restart, which can take hours. Restart every function in the
# checkout and orders stacks now (by stamping STRIPE_KEYS_SAVED_AT on it), so they all use the new keys at once.
# The next `sam deploy` of those stacks removes the stamp again.
if [[ "$ENV" == "dev" ]]; then SUFFIX=""; else SUFFIX="-prod"; fi
STAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
for stack in "greenlove-checkout$SUFFIX" "greenlove-orders$SUFFIX"; do
  fns="$(aws cloudformation list-stack-resources --stack-name "$stack" --profile "$PROFILE" --region us-east-2 \
    --query "StackResourceSummaries[?ResourceType=='AWS::Lambda::Function'].PhysicalResourceId" --output text)"
  for fn in $fns; do
    vars="$(aws lambda get-function-configuration --function-name "$fn" --profile "$PROFILE" --region us-east-2 \
      --query 'Environment.Variables' --output json)"
    env_json="$(STAMP="$STAMP" python3 -c 'import json,os,sys; v=json.load(sys.stdin) or {}; v["STRIPE_KEYS_SAVED_AT"]=os.environ["STAMP"]; print(json.dumps({"Variables": v}))' <<<"$vars")"
    aws lambda update-function-configuration --function-name "$fn" --environment "$env_json" \
      --profile "$PROFILE" --region us-east-2 --query FunctionName --output text >/dev/null
    echo "restarted $fn"
  done
done
