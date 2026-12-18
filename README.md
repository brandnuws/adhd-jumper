# ADHD-jumper

생각이 다른 작업으로 튀었을 때, 에이전트에게 말 한마디로 그 작업을 하던 [Orca](https://github.com/stablyai/orca) 탭으로 넘어가고 단축키 하나로 돌아오는 Orca 플러그인입니다.

*An Orca plugin: tell your agent where your mind just jumped, it switches to the matching tab and flashes the pane; one shortcut takes you back.*

```
에이전트: "아까 레디스 스트림 보던 탭 가자"
   → Redis 탭으로 이동, 도착한 칸이 잠깐 번쩍
   → ⌘⌥J → 방금 떠나온 탭
   → ⌘⌥J → 다시 Redis 탭
```

## 요구 사항

- Orca 1.4.300 이상
- Node.js 18 이상 (`node`가 PATH에 있어야 합니다)
- macOS에서 만들고 검증했습니다. Windows·Linux는 코드상으로 맞춰 두었지만 직접 테스트하지 않았습니다. 칸 번쩍임은 macOS에서만 됩니다.

## 설치

```sh
orca plugin install brandnuws/adhd-jumper
```

플러그인이 코드를 실행하므로 Orca가 승인을 요구합니다. 출력에 나온 권한을 확인한 뒤, 거기 적힌 fingerprint로 다시 실행합니다.

```sh
orca plugin install brandnuws/adhd-jumper --approve <fingerprint>
```

설치한 다음에는 아래 두 가지를 해 주세요.

1. **쓰던 에이전트를 다시 띄웁니다.** 설치 전에 시작한 Claude 같은 에이전트에는 점프 도구(MCP 서버)가 붙어 있지 않습니다.
2. **(선택) `j` 명령을 PATH에 넣습니다.** 플러그인이 켜질 때 `~/.adhd-jumper/bin`에 `j`(macOS·Linux·Git Bash)와 `j.cmd`(Windows)를 만듭니다.
   - macOS·Linux: `export PATH="$HOME/.adhd-jumper/bin:$PATH"`를 셸 설정 파일에 추가
   - Windows: `%USERPROFILE%\.adhd-jumper\bin`을 사용자 환경 변수 `Path`에 추가

## 쓰는 법

| 하고 싶은 것 | 에이전트에게 말로 | 직접 입력 |
|---|---|---|
| 관련 탭으로 가기 | "아까 레디스 보던 탭 가자" | `! j 레디스 redis` |
| 후보 중에서 고르기 | "2번" | `! j 2` |
| 방금 떠나온 탭 ↔ 지금 탭 | "돌아가자" | **⌘⌥J** (Windows·Linux는 **Ctrl+Alt+J**) 또는 `! j` |
| 열린 탭 훑어보기 (화면은 안 움직임) | "지금 뭐 열려 있어?" | |

`! j`는 Claude Code 입력창에서 `!`를 붙여 셸 명령으로 바로 실행하는 방식이라 에이전트가 생각하는 시간 없이 넘어갑니다. 에이전트가 응답하는 중에는 Claude Code가 `!` 명령을 큐에 넣어 두므로, 그럴 때는 Orca 플로팅 터미널(기본 ⌘⌥A)에서 `j`를 실행하세요. 다만 그 경우 단축키로 돌아오는 곳은 플로팅 터미널이 됩니다.

**`! j`를 자주 쓴다면 Claude Code 설정에 `"respondToBashCommands": false`를 넣는 것을 권장합니다.** Claude Code는 기본으로 `!` 명령의 결과에 Claude가 한마디 대답합니다. 이 설정을 넣으면 `! j`를 칠 때마다 대답을 기다리지 않고 바로 다음 일을 할 수 있습니다. 사람이 `!`로 친 명령에만 적용되고, Claude가 작업하면서 스스로 실행하는 명령에는 영향이 없습니다. `~/.claude/settings.json`(Windows는 `%USERPROFILE%\.claude\settings.json`)에 넣습니다.

```json
{
  "respondToBashCommands": false
}
```

상태바 왼쪽 끝의 `⌂ 출발 탭 · ↗ 마지막 탭`이 지금 어디를 오가는지 보여 줍니다. 누르면 출발 탭으로 갑니다.

## 동작 규칙

- **출발 탭은 자동으로 정해집니다.** 점프를 부른 탭이 출발 탭이 되고, 단축키는 출발 탭과 마지막으로 점프한 탭을 오갑니다.
- **확실할 때만 점프합니다.** 1등이 뚜렷하면 바로 가고, 비슷한 후보가 여럿이면 번호 목록만 보여 줍니다.
- **번호 목록은 다음 검색 전까지 남습니다.** `j 2`로 갔는데 원하던 탭이 아니면 바로 `j 3`처럼 다른 번호를 고르면 됩니다. 바로 점프했을 때 같이 나오는 "다른 후보" 번호도 똑같이 고를 수 있습니다.
- **지금 보고 있는 탭도 후보입니다.** 이미 그 탭에 있으면 제자리에서 칸이 번쩍여 알려 줍니다. 단, 부른 탭은 탭 제목으로만 점수를 받습니다. 그 탭의 대화에는 방금 한 말이 들어 있기 때문입니다.
- **탭은 닫지 않습니다.** 화면만 옮깁니다.

## 잘 찾게 하는 요령

- 탭 제목에 들어 있는 낱말을 쓰면 가장 잘 찾습니다.
- 한국어와 영어 표기를 같이 쓰세요: `레디스 redis`. 에이전트에게 말로 하면 에이전트가 알아서 같이 넣습니다.
- 후보가 여럿이면 낱말 하나를 더 붙이세요.

## 문제 해결

| 증상 | 해결 |
|---|---|
| 에이전트가 점프 도구를 안 씀 | 그 에이전트를 다시 띄웁니다. 플러그인을 켜기 전에 시작한 세션입니다 |
| MCP 서버가 `mcp.mjs is missing`으로 실패 | Orca에서 플러그인이 켜져 있는지 확인(`orca plugin list`)한 뒤 에이전트를 다시 띄웁니다 |
| `j: command not found` | 설치 2번처럼 `~/.adhd-jumper/bin`을 PATH에 넣습니다 |
| 칸이 번쩍이지 않음 | macOS가 아니거나, 셸만 떠 있는 칸·원격 칸입니다. 이동은 정상입니다 |

## 지우기

```sh
orca plugin list            # 플러그인 키 확인 (예: brandnuws.adhd-jumper)
orca plugin uninstall <키>
rm -rf ~/.adhd-jumper       # 실행 파일과 출발·마지막 탭 기록
```

## 어떻게 동작하나

- **MCP 서버** (`dist/mcp/server.js`): Orca가 띄우는 에이전트에 `jump`, `jump_to`, `home`, `tabs` 도구를 붙입니다.
- **워커** (`src/worker.ts`): 단축키와 상태바를 맡고, 켜질 때 자기 폴더를 가리키는 `~/.adhd-jumper/mcp.mjs`와 `j` 실행 파일을 만듭니다.
- **탐색**: `orca terminal list`(탭 제목), `orca agent list`(에이전트 마지막 답변), `orca search`(대화 전문 검색) 결과로 점수를 매기고 `orca terminal switch`로 이동합니다.
- **번쩍임**: 도착한 칸의 tty에 배경색 제어 신호(OSC 11)를 보냈다가 원래 색으로 되돌립니다(OSC 111). 글자는 건드리지 않습니다.

## 개발

```sh
npm install
orca plugin types .         # Orca 타입 생성 (.orca/types)
npm run typecheck && npm test
npm run build               # dist/ 갱신: MCP 서버와 j가 쓰는 JS. 소스를 고치면 다시 빌드해서 함께 커밋합니다
orca plugin dev load .      # 개발 폴더로 불러오기
```

## 라이선스

MIT
