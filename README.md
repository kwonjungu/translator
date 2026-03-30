# PDF 안내장 번역기

PDF 문서를 업로드하면 원본 양식을 그대로 유지하면서 HTML 오버레이로 번역해주는 웹 애플리케이션입니다.

## 기능

- PDF 업로드 및 텍스트 자동 추출
- 원본 레이아웃 위에 번역문 오버레이
- 글자 크기 자동 조절 (공간 제한 내 깔끔한 렌더링)
- 번역 표시/숨기기 토글
- 이미지로 저장

## 지원 언어

- 🇬🇧 English (영어)
- 🇨🇳 中文 (중국어)
- 🇻🇳 Tiếng Việt (베트남어)
- 🇰🇭 ភាសាខ្មែរ (캄보디아어/크메르어)
- 🇯🇵 日本語 (일본어)
- 🇷🇺 Русский (러시아어)

## 설치 및 실행

```bash
npm install
```

### 환경 변수

`ANTHROPIC_API_KEY` 환경 변수를 설정하세요:

```bash
export ANTHROPIC_API_KEY=your_api_key_here
```

### 실행

```bash
npm start
```

http://localhost:3000 에서 접속 가능합니다.

## 사용 방법

1. PDF 파일을 드래그 앤 드롭 또는 클릭하여 업로드
2. 번역할 언어 선택
3. "번역 시작" 버튼 클릭
4. 번역 완료 후 "번역 표시/숨기기"로 원본과 비교
5. "이미지로 저장"으로 결과물 다운로드

## 기술 스택

- **Backend**: Node.js, Express
- **PDF 처리**: pdf.js (클라이언트 사이드)
- **번역 API**: Claude API (Anthropic)
- **오버레이**: HTML/CSS absolute positioning + auto font-fitting
