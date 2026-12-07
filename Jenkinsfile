pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
    }
    triggers {
        pollSCM('H/5 * * * *')
    }
    environment {
        DOCKERHUB_USER = 'josephantonyi157'
        FRONTEND_IMAGE = 'josephantonyi157/cravely-frontend'
        BACKEND_IMAGE = 'josephantonyi157/cravely-backend'
        KUBECONFIG = '/etc/cravely-jenkins/config'
        K8S_NAMESPACE = 'cravely'
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build Docker Images') {
            steps {
                sh '''
                    docker build -t $FRONTEND_IMAGE:$BUILD_NUMBER ./frontend
                    docker build -t $BACKEND_IMAGE:$BUILD_NUMBER ./backend
                '''
            }
        }

        stage('Test Docker Images') {
            steps {
                sh '''
                    docker run --rm $FRONTEND_IMAGE:$BUILD_NUMBER nginx -v

                    docker run --rm $BACKEND_IMAGE:$BUILD_NUMBER node --check server.js

                    docker run --rm $BACKEND_IMAGE:$BUILD_NUMBER node --check order-worker.js

                    docker run --rm $BACKEND_IMAGE:$BUILD_NUMBER node --check metrics.js

                    docker run --rm $BACKEND_IMAGE:$BUILD_NUMBER node -e 'require("./metrics.js").register.metrics().then(m => { if (!m.includes("cravely_successful_payments_total")) process.exit(1); console.log("Prometheus metrics test passed"); }).catch(() => process.exit(1))'
                '''
            }
        }

        stage('Push to Docker Hub') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'dockerhub-credentials',
                        usernameVariable: 'DOCKER_USER',
                        passwordVariable: 'DOCKER_TOKEN'
                    )
                ]) {
                    sh '''
                        set +x

                        export DOCKER_CONFIG="$(mktemp -d)"
                        trap 'rm -rf "$DOCKER_CONFIG"' EXIT

                        printf '%s' "$DOCKER_TOKEN" | docker login -u "$DOCKER_USER" --password-stdin

                        docker push $FRONTEND_IMAGE:$BUILD_NUMBER
                        docker push $BACKEND_IMAGE:$BUILD_NUMBER
                    '''
                }
            }
        }

        stage('Deploy to Kubernetes') {
            steps {
                sh '''
                    kubectl -n $K8S_NAMESPACE set image deployment/cravely-backend backend=$BACKEND_IMAGE:$BUILD_NUMBER

                    kubectl -n $K8S_NAMESPACE rollout status deployment/cravely-backend --timeout=180s

                    kubectl -n $K8S_NAMESPACE set image deployment/cravely-worker worker=$BACKEND_IMAGE:$BUILD_NUMBER

                    kubectl -n $K8S_NAMESPACE rollout status deployment/cravely-worker --timeout=180s

                    kubectl -n $K8S_NAMESPACE set image deployment/cravely-frontend frontend=$FRONTEND_IMAGE:$BUILD_NUMBER
                '''
            }
        }

        stage('Verify Kubernetes Rollout') {
            steps {
                sh '''
                    kubectl -n $K8S_NAMESPACE rollout status deployment/cravely-frontend --timeout=180s

                    kubectl -n $K8S_NAMESPACE get deployment cravely-backend cravely-frontend cravely-worker

                    echo "CRAVELY Kubernetes Deployment Successful"
                    echo "Deployed Version: $BUILD_NUMBER"
                '''
            }
        }
    }

    post {
        success {
            echo 'CRAVELY Kubernetes CI/CD pipeline completed successfully!'
        }

        failure {
            echo 'CRAVELY CI/CD pipeline failed. Check console output.'
        }
    }
}
