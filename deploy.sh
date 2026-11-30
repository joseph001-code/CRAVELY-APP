
#!/bin/bash

set -euo pipefail

cd /home/ubuntu/CRAVELY-APP

IMAGE_TAG="${1:-}"

if [[ ! "$IMAGE_TAG" =~ ^[0-9]+$ ]]; then
    echo "Error: Valid Jenkins build number required"
    exit 1
fi

export IMAGE_TAG

echo "=================================="
echo "CRAVELY Deployment Started"
echo "Image Version: $IMAGE_TAG"
echo "=================================="

echo "Validating Compose configuration..."
sudo -n env IMAGE_TAG="$IMAGE_TAG" docker compose -f compose.prod.yaml config --quiet

echo "Pulling Docker Hub images..."
sudo -n env IMAGE_TAG="$IMAGE_TAG" docker compose -f compose.prod.yaml pull

echo "Deploying CRAVELY containers..."
sudo -n env IMAGE_TAG="$IMAGE_TAG" docker compose -f compose.prod.yaml up -d --no-build --force-recreate

echo "Checking application health..."

for attempt in {1..12}; do
    if curl -fsS --max-time 5 http://127.0.0.1/ > /dev/null &&
       curl -fsS --max-time 5 http://127.0.0.1/api/menu > /dev/null; then

        sudo -n env IMAGE_TAG="$IMAGE_TAG" docker compose -f compose.prod.yaml ps

        echo "CRAVELY Deployment Successful"
        echo "Deployed Version: $IMAGE_TAG"
        exit 0
    fi

    echo "Waiting for application... Attempt $attempt"
    sleep 5
done

echo "ERROR: Application health check failed"
exit 1

