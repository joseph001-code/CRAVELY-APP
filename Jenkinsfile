pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
    }

    environment {
        DOCKERHUB_USER = 'josephantonyi157'
        FRONTEND_IMAGE = 'josephantonyi157/cravely-frontend'
        BACKEND_IMAGE = 'josephantonyi157/cravely-backend'
        DEPLOY_HOST = '172.31.45.14'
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

        stage('Deploy to AWS EC2') {
            steps {
                withCredentials([
                    sshUserPrivateKey(
                        credentialsId: 'cravely-deploy-ssh',
                        keyFileVariable: 'DEPLOY_KEY',
                        usernameVariable: 'DEPLOY_USER'
                    )
                ]) {
                    sh '''
                        ssh -i "$DEPLOY_KEY" \
                        -o BatchMode=yes \
                        -o StrictHostKeyChecking=yes \
                        -o UserKnownHostsFile=/var/lib/jenkins/.ssh/known_hosts \
                        -o ConnectTimeout=10 \
                        "$DEPLOY_USER@$DEPLOY_HOST" \
                        "/home/ubuntu/CRAVELY-APP/deploy.sh $BUILD_NUMBER"
                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'CRAVELY CI/CD pipeline completed successfully!'
        }

        failure {
            echo 'CRAVELY CI/CD pipeline failed. Check console output.'
        }
    }
}

