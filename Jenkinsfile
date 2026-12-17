pipeline {
    agent any

    environment {
        REMOTE_DIST = '/home/ubuntu/bioparse-frontend-dist'
    }

    stages {
        stage('Checkout Frontend') {
            steps {
                checkout scm
            }
        }

        stage('Install & Build React + MUI Bundle') {
            steps {
                sh '''
                    export PATH="/opt/homebrew/bin:$PATH"
                    npm ci
                    npm run build
                '''
            }
        }

        stage('Deploy Static Assets to EC2 Nginx') {
            steps {
                withCredentials([string(credentialsId: 'ec2-public-host', variable: 'EC2_HOST')]) {
                    sshagent(credentials: ['bioparse-ec2-pem']) {
                        sh '''
                            ssh -o StrictHostKeyChecking=no ubuntu@${EC2_HOST} "rm -rf ${REMOTE_DIST}/*"
                            scp -o StrictHostKeyChecking=no -r dist/* ubuntu@${EC2_HOST}:${REMOTE_DIST}/
                        '''
                    }
                }
            }
        }
    }

    post {
        success {
            echo 'bioparse-frontend (MUI) deployed cleanly to EC2 Nginx!'
        }
    }
}