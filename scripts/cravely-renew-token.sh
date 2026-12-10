#!/bin/bash

set -euo pipefail
umask 077

TOKEN=$(/usr/local/bin/kubectl \
  --kubeconfig=/etc/rancher/k3s/k3s.yaml \
  create token cravely-jenkins \
  -n cravely --duration=24h)

CA_DATA=$(base64 -w 0 \
  /var/lib/rancher/k3s/server/tls/server-ca.crt)

TMP=$(mktemp /etc/cravely-jenkins/.config.XXXXXX)
trap 'rm -f "$TMP"' EXIT

cat > "$TMP" <<EOF
apiVersion: v1
kind: Config
clusters:
- name: cravely-cluster
  cluster:
    server: https://127.0.0.1:6443
    certificate-authority-data: $CA_DATA
users:
- name: cravely-jenkins
  user:
    token: $TOKEN
contexts:
- name: cravely-context
  context:
    cluster: cravely-cluster
    user: cravely-jenkins
    namespace: cravely
current-context: cravely-context
EOF

chown root:jenkins "$TMP"
chmod 640 "$TMP"

mv -f "$TMP" /etc/cravely-jenkins/config

unset TOKEN CA_DATA

echo "CRAVELY Jenkins token renewed successfully"
