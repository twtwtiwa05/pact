# 개발 안내

PACT를 내 컴퓨터에서 돌리고, 테스트하고, 배포하는 방법이에요. 구조는 [구조와 설계](ARCHITECTURE.md)에 있어요.

## 실행

Node.js 22 이상과 Anthropic API 키가 필요해요.

```bash
npm install
npm run dev    # http://localhost:3000
```

프로젝트 폴더에 `.env.local` 파일을 만들고 키를 넣어요. `.env*` 파일은 `.gitignore`에 들어 있어 저장소에 올라가지 않아요.

```
ANTHROPIC_API_KEY=sk-ant-...
```

키가 없어도 화면은 뜨지만, AI를 부르는 곳에서 "AI를 부르지 못했어요"라는 안내가 나와요.

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm start` | 빌드한 결과 실행 |
| `npm run typecheck` | 타입 검사 |
| `npm test` | 단위 테스트 |

## 환경 변수

| 변수 | 필수 | 설명 |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | 예 | Anthropic API 키. SDK가 직접 읽어요 |
| `DATABASE_URL` | 배포 시 | Postgres 주소(Neon, Supabase 등). `POSTGRES_URL`이라는 이름으로 넣어도 읽어요 |
| `SMTP_USER`, `SMTP_PASS` | 아니요 | 알림 메일 계정(예: Gmail 주소와 앱 비밀번호). 없으면 메일은 건너뛰고 화면의 "단톡용 글 복사하기" 버튼만 써요 |
| `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` | 아니요 | 기본값은 `smtp.gmail.com`, `465`, 서비스 이름 |
| `APP_URL` | 아니요 | 메일에 넣을 서비스 주소. 없으면 Vercel이 주는 주소나 요청에서 읽어요 |
| `AI_MODEL_QUALITY`, `AI_MODEL_FAST` | 아니요 | 모델을 바꿀 때만 써요. 기본값은 `claude-sonnet-5-5`, `claude-haiku-5-5` |

## 저장소

저장할 곳은 환경에 따라 자동으로 골라요([store/index.ts](../src/lib/server/store/index.ts)).

| 조건 | 저장되는 곳 |
| --- | --- |
| `DATABASE_URL`이 있음 | Postgres. 테이블 두 개(`ht_rooms`, `ht_counters`)는 처음 쓸 때 자동으로 만들어요 |
| 로컬이고 `DATABASE_URL`이 없음 | `.data/rooms/` 폴더에 방마다 JSON 파일 하나 |
| Vercel인데 `DATABASE_URL`이 없음 | 서버 메모리. 방이 유지되지 않으니 배포에서는 꼭 데이터베이스를 연결해요 |

## 테스트

```bash
npm test
```

단위 테스트 34개가 있어요. 데이터베이스와 AI 키 없이 돌아가요.

| 파일 | 확인하는 것 |
| --- | --- |
| [room.test.ts](../src/lib/server/room/room.test.ts) (20개) | 다른 팀원 시점의 화면에 내 대화·요약·수정 요청이 없는지, 방의 단계가 맞게 넘어가는지, 완료는 담당자 본인만 누를 수 있는지, 비밀번호를 여러 번 틀리면 잠기는지, 데모 방의 "일주일 뒤로"가 맞게 동작하는지 |
| [guard.test.ts](../src/lib/server/ai/guard.test.ts) (14개) | AI가 쓴 합의안에 사람 이름, 비난하는 낱말, 그대로 옮긴 문장이 있으면 막는지, 날짜와 선후 관계와 작업량 쏠림을 잡는지 |

## 배포

Vercel과 Postgres 조합을 기준으로 만들었어요.

1. Postgres 데이터베이스를 하나 만들고 주소를 `DATABASE_URL`로 넣어요.
2. `ANTHROPIC_API_KEY`를 넣어요.
3. 배포해요. 프레임워크는 [vercel.json](../vercel.json)에 Next.js로 적어 두었어요.

합의안 생성은 30초 안팎 걸려요. 관련 API 경로에는 실행 시간 상한을 넉넉히 잡아 두었어요(합의안 300초, 과제 분석 120초, 대화와 마음 전하기 60초). 과제 안내문 PDF는 4MB까지 받아요.

## 데모 방

첫 화면의 **데모 체험하기**를 누르면 예시 방이 새로 복제돼요. 방문자마다 별도의 방이에요([seed.ts](../src/lib/server/demo/seed.ts)).

- 과제 하나와 팀원 네 명이 있어요. 민지·도윤·하은은 이미 자기 상황을 말한 상태이고, 방문자는 네 번째 팀원 "지호"로 들어가요.
- 미리 들어 있는 것은 세 사람이 한 말뿐이에요. 합의안, 마음 전하기, 계획 다시 짜기의 AI 응답은 방문자의 답과 함께 매번 실제로 모델을 불러 만들어요.
- 화면 아래 **데모용** 띠에 버튼 세 가지가 있어요([actions.ts](../src/lib/server/demo/actions.ts)). 실제 방에는 나오지 않아요.

| 버튼 | 하는 일 |
| --- | --- |
| 다른 팀원으로 보기 | 다른 팀원의 화면으로 바꿔요. 서로 쓴 글이 보이지 않는 것을 확인할 수 있어요 |
| 나머지 팀원 동의 | 방문자를 뺀 세 명이 합의안에 동의한 것으로 처리해요 |
| 일주일 뒤로 | 날짜를 7일 이상 넘겨 한 팀원의 할 일이 기한을 넘기게 해요. 방마다 한 번만 쓸 수 있어요 |

계획 다시 짜기를 시작하면 나머지 세 명의 답은 자동으로 채워져요.

## 한도

비용이 갑자기 늘지 않도록 [config.ts](../src/lib/config.ts)에 한도를 두었어요.

| 대상 | 한도 |
| --- | --- |
| 방 하나의 AI 호출 | 150회 |
| 한 라운드의 수정 반영 | 5번 |
| 같은 IP의 하루 방 만들기 / 과제 분석 / 데모 방 | 20 / 30 / 20 |
| 서비스 전체의 하루 AI 호출 | 2,000회 (그 가운데 합의안 생성은 250회) |
| 서비스 전체의 하루 방 만들기 / 과제 분석 / 데모 방 | 150 / 100 / 150 |

한도를 넘으면 그날은 "지금은 이용이 많아요"라는 안내가 나오고 AI를 부르지 않아요.
