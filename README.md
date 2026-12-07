# VOLFORCE RANKING

GitHub Pages용 정적 사이트입니다. 서버나 데이터베이스, npm 패키지 설치가 필요하지 않습니다. 브라우저의 JavaScript가 검색과 페이지 전환을 처리합니다.

## 로컬에서 보기

로컬 미리보기에는 Node.js가 필요합니다. 로컬 실행을 생략하고 GitHub Actions로 빌드·배포해도 됩니다. `web/index.html` 또는 `dist/index.html`을 직접 더블클릭해서 여는 방식은 지원하지 않습니다.

Node.js 24 설치 후 이 폴더에서 `npm run dev`를 실행하고 http://localhost:4173 을 엽니다. 종료는 Ctrl+C입니다. `npm test`로 검증하고 `npm run build`로 `dist`를 생성합니다. HTML 파일을 더블클릭하면 데이터 요청이 차단될 수 있으므로 로컬 서버를 사용합니다.

현재 환경처럼 `node`만 있고 `npm` 명령이 없다면 `node scripts/build.mjs` 실행 후 `node scripts/serve.mjs`를 실행하면 됩니다. 검증 명령은 `node --test`입니다.

## GitHub 웹사이트에서 첫 배포

1. GitHub에서 **New repository**로 공개(Public) 저장소를 만듭니다. 이름은 예를 들어 `volforce-ranking`으로 하고 **Add a README file**을 선택해 `main` 브랜치로 생성합니다.
2. 저장소에서 **Add file → Upload files**를 선택합니다. 이 프로젝트의 `data`, `img`, `scripts`, `test`, `web` 폴더와 `package.json`, `README.md`를 업로드하고 **Commit changes**를 누릅니다. 바깥 프로젝트 폴더 자체가 아니라 그 안의 폴더/파일들을 올립니다. `dist`와 `node_modules`는 올리지 않습니다. 폴더별로 나눠 올려도 됩니다.
3. 숨김 폴더 `.github` 업로드가 어려우면 **Add file → Create new file**을 누르고 파일 이름에 `.github/workflows/pages.yml`을 입력합니다. 로컬의 같은 파일 내용을 모두 붙여넣고 **Commit changes**를 누릅니다.
4. 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
5. **Actions → Deploy ranking to GitHub Pages → Run workflow**에서 `main`을 선택해 실행합니다. 첫 업로드 때 Pages 설정 전 실행이 실패했다면 이 단계에서 다시 실행하면 됩니다.
6. 실행에 녹색 체크가 뜨면 **Settings → Pages → Visit site**로 접속합니다. 주소는 보통 `https://사용자명.github.io/저장소명/`입니다.

참고: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## 이후 데이터 갱신

GitHub의 `data` 폴더를 연 뒤 **Add file → Upload files**로 새 `YYYY-MM-DD.csv`를 올리고 커밋하면 자동으로 재배포됩니다. 과거 파일을 지울 필요는 없습니다. 날짜가 가장 최신인 파일만 사용합니다. 같은 날짜의 파일을 수정해도 자동 배포됩니다. 화면의 Last update는 CSV 파일명의 날짜입니다.

CSV는 UTF-8, 헤더 없이 `ID,Username,Volforce` 순서입니다. 쉼표나 따옴표를 포함한 이름은 표준 CSV 인용 방식으로 저장합니다. ID 중복, 형식 오류, 범위 밖 볼포스가 있으면 배포를 중단하고 Actions 로그에 오류를 남깁니다. 이때 기존 배포는 유지됩니다.

## 동작 방식

- Volforce 내림차순, 동점은 `1, 2, 2, 4` 방식의 공동 순위입니다. 동점 안에서는 ID순으로 표시합니다.
- 페이지당 100명. 검색은 ID 또는 Username이 완전히 일치하는 경우만 포함하며, 영문은 대문자로 변환합니다. 부분 일치는 지원하지 않습니다. 특수문자는 정규식이 아닌 문자 그대로 검색합니다. 앞뒤 검색 공백은 제거합니다.
- 정확 검색 데이터는 검색어별 결과 행 전체를 256개 파일에 나눠 저장합니다. 검색 시 파일 하나만 읽으며 결과에는 순위, ID, 닉네임, 볼포스가 모두 들어 있습니다. 결과 페이지 전환에는 추가 요청이 없습니다. 첫 화면에서 전체 CSV를 다운로드하지 않습니다.
- 랭킹 데이터는 100명 단위 JSON이며 브라우저 캐시는 최대 24개입니다. 일반 랭킹은 페이지별로 요청하며, 검색 결과는 검색 파일 하나에서 표시합니다.
- `scripts/levels.json` 계급을 4등분하며 구간은 하한 포함, 상한 제외입니다. 아이콘은 파일에 적힌 순서대로 `img/01.png`부터 사용합니다.
- 분포는 검색과 관계없이 전체 기준입니다. 누적은 해당 세부 계급 이상이며 상위 비율은 누적 / 전체 × 100입니다. 표시는 소수점 2자리 반올림입니다.
- 화면은 영어와 흰색 배경을 사용하며 외부 폰트를 요청하지 않습니다.

## 파일 구성

| 경로 | 역할 |
| --- | --- |
| `web/` | 화면 HTML, CSS, JavaScript |
| `scripts/levels.json` | 계급 이름·구간·색상 설정 |
| `scripts/build.mjs` | CSV 검증 및 정적 데이터 생성 |
| `scripts/serve.mjs` | 로컬 미리보기 서버 |
| `.github/workflows/pages.yml` | 검증, 빌드, GitHub Pages 배포 |
| `test/` | 순위·계급·검색·10만 명 검증 |
| `dist/` | 자동 생성 결과. 직접 수정하지 않습니다. |
