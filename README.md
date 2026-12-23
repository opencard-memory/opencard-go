# OpenCard Go

`https://go.opencard.uk` — OpenCard 공식 단축 URL 서비스. 긴 주소를 `go.opencard.uk/코드`로 줄이고, 클릭 수·최근 접속 통계, QR 코드(SVG), 만료 기간, OpenCard One 로그인 관리를 제공합니다.

**홈서버(`opencard`)에 의존하지 않습니다.** Cloudflare Workers + Workers KV 위에서 동작하므로 홈서버가 꺼져 있어도 단축 링크와 통계는 계속 살아 있습니다.

## 구성

| 구성요소 | 내용 |
| --- | --- |
| 프론트엔드 + API + 리다이렉트 | Cloudflare Worker `opencard-go` (단일 ES 모듈, `dist/worker.js`) |
| 데이터 저장 | Workers KV 네임스페이스 `opencard-go` (바인딩 `GO_KV`): `link:<code>`, `official:index`, `blocklist`, `owner:<hash>` |
| QR 코드 | `src/qr.js` — 외부 의존성 없는 순수 JS QR 인코더(바이트 모드, ECC M, 버전 1–10, SVG 출력) |
| 로그인(선택) | OpenCard One OAuth 2.0 + PKCE(public first-party client `opencard-go`, `account.opencard.uk`) |
| 도메인 | `go.opencard.uk` — Cloudflare DNS `AAAA 100::`(proxied) + Workers Route `go.opencard.uk/*` |
| 정적 자산 | `public/` — `/`, `/admin`, `/terms`, `/privacy`, `/robots.txt`, `/sitemap.xml`, `/favicon.svg`, `/404` |

## 기능

- **URL 단축**: `http://`, `https://`만 허용. 자동 6자 코드(`abc...` 혼동 문자 제외) 또는 **커스텀 슬러그**(2–32자, 영문 소문자·숫자·`-`·`_`, 예약어 보호).
- **만료 기간**: 만료 없음(기본) / 1일 / 7일 / 30일. 만료된 링크는 `410 Gone` 안내 페이지를 보여 주고 정리됩니다.
- **리다이렉트**: 기본 `302`(통계 권장), `301` 선택 가능. `Location`은 생성 시 검증된 http(s) 주소만 허용합니다.
- **통계**: 링크별 클릭 수·최근 접속 시각. 리다이렉트 시마다 갱신합니다(Workers KV에는 원자적 증가가 없어 동시 폭주 시 드물게 일부가 누락될 수 있는 best-effort 집계입니다).
- **QR 코드**: `/qr/:code`(SVG), `/qr/:code/download`(SVG 다운로드). 서버에서 로컬 생성하며 외부 API를 쓰지 않습니다.
- **OpenCard One 연동(선택)**:
  - 로그인 없이 바로 단축 가능. 생성 응답의 `manageToken`이 브라우저(localStorage)에 저장되어 그 브라우저에서 통계 확인·삭제가 가능합니다.
  - `OpenCard One으로 로그인` 시 OAuth 2.0 + PKCE로 `account.opencard.uk` 로그인 → 내 단축 링크 목록·클릭 통계·삭제를 계정 기준으로 관리합니다.
- **공식 단축 링크**: `/cloud`, `/one`, `/ai`, `/studio`, `/status`, `/support`, `/docs`, `/developers`, `/blog`, `/paste`, `/voice`, `/metro`, `/message`, `/pdf`, `/code`, `/news`, `/tv`, `/maps`, `/keepfree`, `/home` (20개) — `/admin` 또는 시드로 관리.
- **피싱·악성 차단 검증**:
  - `http`/`https` 외 스킴(`javascript:`, `data:`, `file:`, `ftp:` 등) 차단
  - 아이디·비밀번호 포함 URL 차단
  - `localhost`, 사설/예약 IPv4·IPv6(`10/8`, `127/8`, `172.16/12`, `192.168/16`, `169.254/16`, `::1`, `fe80::`, `fc00::` 등), 내부 호스트(`.local`, `.internal` 등) 차단
  - `go.opencard.uk` 및 하위 도메인으로 돌아가는 자기 순환 루프 차단
  - 퓨니코드/국제화 도메인(`xn--`, 비ASCII) 차단
  - 브랜드 사칭 추정 도메인 차단(예: `paypal-verify-login.com`, `appleid-support.net` 등 — 공식 도메인 외에 브랜드+피싱 키워드/하이픈 조합)
  - 기본 차단 목록(Google Safe Browsing 테스트 도메인) + `/admin`에서 관리하는 차단 도메인 목록
  - IP당 생성 빈도 제한(10분에 120건, 요청이 아닌 **성공 생성** 기준)
- **KO/EN**: `KO/EN` 토글 + `detectLang()`(`?lang=` → `localStorage` → `navigator.languages` 자동 감지).
- **디자인 & SEO**: OpenCard 다크 모던 UI, 모바일 390×844 최적화, canonical·hreflang·OG·JSON-LD, `robots.txt`, `sitemap.xml`, 약관/방침 `/terms`·`/privacy`(KO/EN).

## API

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| GET | `/api/health` | Worker 헬스 체크 `{ok:true}` |
| POST | `/api/shorten` | `{url, slug?, expiresIn?: "none"\|"1d"\|"7d"\|"30d", redirectType?: 301\|302}` → 201 `{ok, link, shortUrl, qrUrl, manageToken, anonymous}`. 로그인 시 `Authorization: Bearer <One access_token>` 동봉 |
| GET | `/api/link/:code` | 링크 정보·통계. `X-Manage-Token` 또는 소유자 Bearer/관리자면 `canManage:true` |
| PATCH | `/api/link/:code` | `{url?, expiresIn?, redirectType?}` 수정(관리 토큰/소유자/관리자). 공식 링크는 관리자만 |
| DELETE | `/api/link/:code` | 삭제(관리 토큰/소유자/관리자). 공식 링크는 사용자 삭제 불가 |
| GET | `/api/links` | OpenCard One 로그인 사용자의 내 단축 링크 목록(최대 30개) |
| GET | `/api/official` | 공식 단축 링크 목록 |
| GET | `/api/stats` | 공개 통계(전체 링크·누적 클릭·공식·활성) |
| GET | `/qr/:code` · `/qr/:code.svg` · `/qr/:code/download` | QR 코드 SVG |
| GET | `/:code` | `302`(또는 `301`) 리다이렉트. 없으면 404 페이지, 만료 시 410 페이지 |

### 관리자 API (`Authorization: Bearer <GO_ADMIN_TOKEN>` 또는 `X-Admin-Token`)

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| GET | `/api/admin/overview` | 통계·전체 링크 목록·공식 링크·차단 목록 |
| POST | `/api/admin/official` | `{code, url, title, titleEn, description?, descriptionEn?, redirectType?}` 공식 링크 생성/수정 |
| DELETE | `/api/admin/link/:code` | 임의 링크 삭제 |
| POST | `/api/admin/seed` | `OFFICIAL_SEED` 20개 공식 링크 재적용(클릭 수 유지) |
| POST | `/api/admin/blocklist` | `{domain, reason?}` 차단 도메인 추가 |
| DELETE | `/api/admin/blocklist/:domain` | 차단 도메인 제거 |

관리자 페이지: `https://go.opencard.uk/admin` — 토큰은 `sessionStorage`에만 보관합니다. 토큰 값은 볼트 `GO_ADMIN_TOKEN`에 있습니다.

## OpenCard One OAuth 연동

- `account.opencard.uk/oauth/authorize` → `/oauth/token` → `/oauth/userinfo` (Authorization Code + PKCE S256)
- `opencard-go`는 `dc01` `one.js`의 `seedOAuthClients()`에 first-party public 클라이언트로 등록되어 있습니다:
  - `client_id`: `opencard-go`
  - `redirect_uris`: `https://go.opencard.uk/oauth/callback`, `https://go.opencard.uk/oauth/callback.html`
  - `token_endpoint_auth_method`: `none` (비밀 값 없이 PKCE만 사용)
- 로그인 세션(액세스/리프레시 토큰)은 탭 단위 `sessionStorage`에 보관하며, `/api/links` 등에서 Bearer 토큰을 `account.opencard.uk/oauth/userinfo`로 검증해 `sub` 소유권을 확인합니다.

## 빌드 · 배포

```bash
# 1) 정적 자산 + QR 인코더 + Worker 번들
python3 scripts/build.py        # -> dist/worker.js

# 2) Cloudflare 배포 (KV 생성 → Worker 업로드 → 공식 링크 시드 → DNS/라우트)
CLOUDFLARE_STATUS_TOKEN="$CLOUDFLARE_STATUS_TOKEN" \
GO_ADMIN_TOKEN="$GO_ADMIN_TOKEN" \
UPSTASH_REDIS_REST_URL="$UPSTASH_REDIS_REST_URL" \
UPSTASH_REDIS_REST_TOKEN="$UPSTASH_REDIS_REST_TOKEN" \
python3 scripts/deploy.py
```

- 비밀 값은 저장소에 없습니다. 모두 `vault`(`CLOUDFLARE_STATUS_TOKEN`, `GO_ADMIN_TOKEN`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)에 있으며 `scripts/deploy.py`가 Worker 비밀 바인딩(`secret_text`)으로 주입합니다.
- 배포 시 KV `official:index`와 공식 링크 20개를 시드하며, 기존 링크의 클릭 수는 유지합니다.

### Cloudflare 리소스

- Account ID: `c8d5330266914c4549b5ae3da3c9ecc0`
- Zone `opencard.uk`: `b58b38737d539b37cc30974e150d837d`
- Worker: `opencard-go`
- KV namespace `opencard-go`: `6d6c71a7383645c18aef24a95bce289f`
- Route: `go.opencard.uk/*` → `opencard-go` (DNS `AAAA go.opencard.uk 100::` proxied)
- Upstash Redis `opencard-edge` (Tokyo `ap-northeast-1`, Free) — `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` 바인딩

### Upstash Redis (`opencard-edge`) — 클릭 수 · Rate Limit

- **클릭 수**: 리다이렉트마다 KV를 쓰지 않고 Upstash `oc:go:clicks:<code>`를 `INCR` + `oc:go:lastclick:<code>`를 `SET`합니다. 조회(`/api/link/:code`, `/api/official`, `/api/links`, `/api/stats`, `/api/admin/overview`)는 KV의 기본 `clicks`에 Redis 델타를 합산해 보여 줍니다.
- **내구성**: 100클릭(`CLICK_FLUSH_EVERY`)마다(또는 링크 수정 시) 델타를 KV `link:<code>`의 기본 값으로 접어 넣고 델타를 비웁니다. 링크 삭제 시 Redis 키도 지웁니다.
- **Rate Limit**: 단축 생성(IP당 10분 120회, `oc:go:rl:shorten:<ip>`)과 관리자 로그인 실패(IP당 10분 30회, `oc:go:rl:admin:<ip>`)를 `INCR` + `EXPIRE NX`(Upstash)로 검사합니다. 정상 관리자 토큰은 실패 카운터와 무관하게 통과합니다.
- **폴백**: Upstash가 설정되지 않았거나 요청이 실패하면 기존 KV 클릭 카운터와 in-memory rate limit으로 자동 폴백합니다.

### 참고: KV 일관성

Workers KV는 결과적 일관성을 가지며 `list` 캐시가 최대 60초 지연될 수 있습니다. 그래서 공식 링크 목록(`/api/official`)과 관리자 콘솔의 공식 링크 섹션은 `official:index` 키를 직접 읽어 최신 상태를 유지하고, 리다이렉트·단건 조회(`/api/link/:code`)는 키 직접 조회로 즉시 반영됩니다. `GET /api/stats`와 관리자 콘솔의 전체 링크 목록은 KV list 메타데이터를 사용하므로 방금 만든/삭제한 링크가 최대 약 1분 뒤에 반영될 수 있습니다.

## 저장소 구조

```
src/worker.js     Worker 본체 (라우팅, API, 검증, 인증, 관리자, 리다이렉트)
src/qr.js         순수 JS QR 인코더 (SVG 출력)
public/           index.html · app.js · styles.css · admin.html · admin.js
                  terms.html · privacy.html · legal.js · 404.html
                  robots.txt · sitemap.xml · favicon.svg
scripts/          build.py (번들) · deploy.py (Cloudflare 배포 + 시드)
dist/worker.js    빌드 산출물
```
