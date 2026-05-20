# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

UI/UX 포트폴리오용 모바일 반응형 TODO 웹앱. **빌드 도구 / 패키지 매니저 / 테스트 러너 없음** — 의존성은 Google Fonts 한 줄뿐이고 나머지는 vanilla HTML/CSS/JS.

3개 파일 구성:
- `index.html` — 시맨틱 마크업 + 헤더의 FOUC 방지 inline 스크립트
- `style.css` — 디자인 토큰, mobile-first 레이아웃, bento grid, 라이트/다크 테마
- `script.js` — 상태 관리, 렌더, 테마 토글

## 실행 / 확인

```bash
# 파일을 직접 열거나
xdg-open index.html        # macOS: open / Windows: start

# 정적 서버로 띄우려면 (localStorage·View Transitions 모두 file:// 에서도 동작은 함)
python3 -m http.server 8000
# 또는
npx serve .
```

빌드/린트/테스트 명령은 없음. 변경 검증은 **브라우저에서 직접 동작 확인**이 유일한 방법. UI 변경 후에는 다음을 직접 확인:
- 데스크탑(≥760px) ↔ 모바일(<430px) 리사이즈로 bento ↔ stack 전환
- 다크/라이트 토글 후 새로고침 → 선택 유지 (localStorage)
- 체크/삭제/필터 흐름

## 아키텍처 — 알아야 할 비자명한 부분

### 상태 관리
`script.js`의 `state` 객체 하나가 single source of truth:
```js
{ todos: [...], filter: 'all' | 'active' | 'done', draft: { category, priority } }
```
모든 mutation 후 `save()` → `render()` 순서. 부분 렌더 없이 리스트 전체를 다시 그림 (항목 수가 적어서 의도적인 선택).

### 삭제 애니메이션의 순서
`deleteTodo(id)`는 DOM에 `.is-removing` 클래스를 먼저 붙이고 `animationend`를 기다린 뒤에 state에서 제거함. State 먼저 빼면 re-render가 노드를 즉시 날려서 애니메이션이 안 보임. **이 순서 깨지 않게 주의.**

### 테마 시스템 — 3곳에서 동기화 필요
1. `index.html` `<head>`의 inline 스크립트 — FOUC 방지용. CSS 파싱 전에 `data-theme="light"`를 미리 적용
2. `script.js`의 `THEME_KEY = 'todo.bento.theme'` — inline 스크립트의 문자열과 **반드시 일치**
3. `style.css`의 `[data-theme="light"]` 블록 — CSS 변수 오버라이드

테마 키나 attribute 이름을 바꾸려면 세 곳을 동시에 수정해야 함.

### Hairline 토큰
다크 테마에서 자연스러운 `rgba(255,255,255,0.04~0.08)` 패턴은 라이트 테마에서는 invisible해짐. 그래서 `--hairline`, `--hairline-2`, `--hairline-3` 토큰으로 추상화돼 있음. **새로운 미세 표면(태그/카운트 칩 등)을 추가할 때 하드코딩된 흰색 rgba 쓰지 말고 토큰 사용.**

### View Transitions API + Fallback
테마 토글은 `document.startViewTransition()` + `clipPath` 키프레임으로 클릭 좌표에서 원형 reveal. **3단 fallback**:
- API 미지원(Firefox 등) → 즉시 적용 (CSS color transition이 부드럽게 마무리)
- `prefers-reduced-motion: reduce` → 즉시 적용
- 정상 경로 → 원형 reveal

`::view-transition-old/new(root)`의 기본 cross-fade는 `style.css`에서 `animation: none`으로 끄고, JS가 `pseudoElement: '::view-transition-new(root)'`에 직접 애니메이션 적용함.

### 카테고리 / 우선순위 색상은 두 곳에 정의
- CSS 변수 `--c-dev`, `--c-design`, … / `--p-urgent`, … (CSS 측 표현)
- `script.js`의 `CATEGORY_COLORS`, `PRIORITY_COLORS` (인라인 style로 `--cat-color`, `--pri-color` 주입)

리스트 항목의 좌측 우선순위 막대와 태그 dot 색은 JS가 인라인 `style.setProperty()`로 주입한 CSS 변수에서 옴. **카테고리/우선순위를 추가하면 양쪽 다 업데이트 필요.**

### 반응형 브레이크포인트
mobile-first. `@media (min-width: 760px)`에서 bento grid 2컬럼으로 전환 (`grid-template-areas`로 stats/input/filter/list 배치). `1080px`에서 좌측 컬럼 폭만 살짝 확장.

## 디자인 의도 (방향 결정시 참고)

- **포인트 그라데이션 절제**: 보라→핑크 그라데이션은 추가 버튼·진행률 링·활성 필터·완료 체크에만 사용. 일반 UI는 단색 다크/라이트
- **케이스 스터디 친화**: 사용자는 UI/UX 공부 중인 개발자로, 결과물을 포트폴리오로 사용함. 시각적 임팩트보다 정보 위계·의도 설명 가능성을 우선
- **모바일 우선이지만 데스크탑도 1급 시민**: 데스크탑 bento 레이아웃이 케이스 스터디 화면으로 잘 나오는 게 중요
