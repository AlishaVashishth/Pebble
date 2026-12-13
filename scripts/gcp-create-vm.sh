#!/usr/bin/env bash
# Creates the GCP resources needed for Pebble: a static IP, an e2-standard-2 VM
# (Ubuntu 24.04, 40 GB disk) and firewall rules for tcp:80,443 (plus SSH from
# your IP). Prints everything it will create and asks for confirmation first.
#
# It is NEVER run automatically — review it, edit the variables, execute it
# yourself from a machine with gcloud installed and authenticated.

set -euo pipefail

# ── edit these ────────────────────────────────────────────────────────────────
PROJECT="${PROJECT:-pebble-project}"          # your GCP project id
REGION="${REGION:-us-central1}"
ZONE="${ZONE:-us-central1-a}"
VM_NAME="${VM_NAME:-pebble-vm}"
MACHINE_TYPE="${MACHINE_TYPE:-e2-standard-2}" # 2 vCPU / 8 GB
BOOT_DISK_GB="${BOOT_DISK_GB:-40}"
SSH_SOURCE_IP="${SSH_SOURCE_IP:-0.0.0.0/0}"   # CHANGE to YOUR_IP/32 for production
# ──────────────────────────────────────────────────────────────────────────────

STATIC_IP_NAME="${VM_NAME}-ip"
FW_HTTP_NAME="${VM_NAME}-http"
FW_SSH_NAME="${VM_NAME}-ssh"

echo "This script will create the following GCP resources in project '$PROJECT':"
echo "  1. Static IP   : $STATIC_IP_NAME                (region $REGION)"
echo "  2. VM          : $VM_NAME                       ($ZONE, $MACHINE_TYPE, Ubuntu 24.04, ${BOOT_DISK_GB} GB pd-balanced, tags http-server,https-server)"
echo "  3. Firewall    : $FW_HTTP_NAME                  (allow tcp:80,tcp:443 from 0.0.0.0/0 -> tags http-server,https-server)"
echo "  4. Firewall    : $FW_SSH_NAME                   (allow tcp:22 from $SSH_SOURCE_IP)"
echo
echo "Nothing else is created or changed. Costs: e2-standard-2 + pd-balanced disk + a reserved static IP."
echo
read -r -p "Type 'yes' to continue: " answer
[ "$answer" = "yes" ] || { echo "aborted"; exit 1; }

echo "== 1/4 reserving static IP $STATIC_IP_NAME =="
gcloud compute addresses create "$STATIC_IP_NAME" --project="$PROJECT" --region="$REGION"
STATIC_ADDRESS="$(gcloud compute addresses describe "$STATIC_IP_NAME" --project="$PROJECT" --region="$REGION" --format='value(address)')"
echo "   static IP: $STATIC_ADDRESS   <- use this in DNS and in CORS_ORIGINS / Google origins"

echo "== 2/4 creating VM $VM_NAME =="
gcloud compute instances create "$VM_NAME" \
  --project="$PROJECT" \
  --zone="$ZONE" \
  --machine-type="$MACHINE_TYPE" \
  --image-family=ubuntu-2404-lts-amd64 \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size="${BOOT_DISK_GB}GB" \
  --boot-disk-type=pd-balanced \
  --tags=http-server,https-server \
  --address="$STATIC_ADDRESS"

echo "== 3/4 firewall: allow tcp:80,443 =="
gcloud compute firewall-rules create "$FW_HTTP_NAME" \
  --project="$PROJECT" \
  --direction=INGRESS \
  --action=ALLOW \
  --rules=tcp:80,tcp:443 \
  --target-tags=http-server,https-server \
  --source-ranges=0.0.0.0/0

echo "== 4/4 firewall: allow tcp:22 from $SSH_SOURCE_IP =="
gcloud compute firewall-rules create "$FW_SSH_NAME" \
  --project="$PROJECT" \
  --direction=INGRESS \
  --action=ALLOW \
  --rules=tcp:22 \
  --source-ranges="$SSH_SOURCE_IP"

echo
echo "Done. Next:"
echo "  ssh $(gcloud compute instances describe "$VM_NAME" --project="$PROJECT" --zone="$ZONE" --format='value(users[0])')@$STATIC_ADDRESS"
echo "  then follow DEPLOY_GCP.md section 2 (install Docker) and 3 (.env + up)."
