# 0003. BE/FE Connection
- 상황: BE와 FE를 연결할 방식을 선택해야 함
- 선택지: git submodule / 고정 커밋을 clone하는 스크립트 / Docker 이미지 빌드 시 clone
- 결정: Docker 이미지 빌드 시 clone
- 이유: Container를 이용해 버전 충돌을 줄일 수 있기 때문이다.
- 결과 및 한계:
  - commit-hash 파일로 명시
  - 분석에 쓰는 로컬 Backend/·Frontend/와 Docker가 빌드하는 커밋이 같아야 함
  - 빌드할 때 GitHub 접속이 필요하고, 특정 커밋을 가져오려면 전체 SHA가 필요함
