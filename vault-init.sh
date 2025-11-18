#!/bin/sh
set -e

echo "Waiting for Vault to be ready..."
sleep 5

echo "Enabling KV secrets engine v2..."
vault secrets enable -version=2 -path=secret kv || echo "Secret engine already enabled"

echo "Creating sample policy for user data access..."
vault policy write user-data-policy - <<EOF
path "secret/data/users/*" {
  capabilities = ["create", "read", "update", "delete", "list"]
}

path "secret/metadata/users/*" {
  capabilities = ["list", "read", "delete"]
}
EOF

echo "Vault initialization completed successfully!"
