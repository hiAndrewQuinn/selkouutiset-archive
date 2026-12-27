pipeline {
  agent { label 'rust-builder' }

  options {
    disableConcurrentBuilds()
    timeout(time: 15, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '15'))
  }

  environment {
    HUGO_ENVIRONMENT = 'production'
  }

  stages {
    stage('Build and verify archive') {
      steps {
        sh '''
          set -eu
          git submodule update --init content
          mkdir -p .ci-tools
          curl -fsSL --retry 3 https://github.com/gohugoio/hugo/releases/download/v0.123.0/hugo_extended_0.123.0_linux-amd64.tar.gz |
            tar -xz -C .ci-tools hugo
          HUGO="$PWD/.ci-tools/hugo" scripts/build-site.sh .ci-site
          python3 scripts/check-site.py .ci-site
        '''
      }
    }
  }
}
