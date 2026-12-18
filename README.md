# ClipLearning（クリップラーニング）

資格試験の学習者を対象に、学習開始の負担を減らすことを目的とするiPhone向けショート動画学習アプリの試作です。60〜90秒の動画によるインプットと直後の問題演習を組み合わせる学習体験を設計しました。2026年8月にMVPの機能実装を完了し、9月まで修正を行いました。認証、教材取得、動画進捗、回答提出、解説、再開導線の実装を含みます。学習動画・音声は未制作で、実動画URLはダミーです。

このリポジトリは就職活動・学習用に整理したソースコードの公開版です。アプリストアへの公開や実サービス運用は行っていません。

## 技術スタック

- React Native / Expo（SDK 54）/ TypeScript / Expo Router
- expo-video：動画の再生・再生進捗の取得
- Supabase：PostgreSQL、Authentication、RLS、RPC
- Cloudflare Stream：動画配信を想定（実動画URLは未設定）
- Git / GitHub
- Codex / ChatGPT：生成AIによる開発支援

## 起動

1. Node.js 20.19以上とnpmを用意し、このフォルダーで `npm ci` を実行。
2. 新規の検証用Supabaseで `supabase/migrations/001_extensions_profiles.sql` から `005_rpc_functions.sql` まで番号順に個別実行し、最後に `supabase/seed.sql` を実行。詳細は `supabase/README.md`。
3. `.env.example`を`.env`へコピーし、自分の検証用Supabaseの `EXPO_PUBLIC_SUPABASE_URL` と `EXPO_PUBLIC_SUPABASE_ANON_KEY` を設定。service-roleキーを使わない。
4. Supabaseメール／パスワード認証を設定。メール確認が有効な場合は確認メール処理後にログイン。
5. `npx expo start` を実行し、SDK 54に対応するExpo GoまたはiOS開発環境で確認。
6. 実動画の一連テストには、使用権限のある動画のStream UIDと公開再生URLをvideosへ設定。

## 内容

- app/：Expo Routerの画面ルート。
- src/features/：認証、カリキュラム、動画、問題、結果、進捗、RPC型・検証。
- lib/supabase.ts：認証セッションを永続化する単一クライアント。
- supabase/migrations/：11テーブル、制約、RLS、列権限、RPC。
- supabase/seed.sql：匿名の開発教材（1コース、1単元、1レッスン、2動画、2問題、8選択肢）。個人の履歴なし。
- IMPLEMENTATION_DECISIONS.md、AI_IMPLEMENTATION_LOG.md：設計とAI支援の記録。

## 初回資料作成時の検証（2026-10-01）

以下は2026年10月1日の既存検証記録です。

既存node_modulesを使った型チェック終了コード0。ESLintは0 errors / 1 warning（lib/supabase.ts:29、不要なeslint-disable）。Expo Doctorは17/18成功、expo 54.0.36に~54.0.37、expo-constants 18.0.13に~18.0.14が推奨されました。依存バージョンは変更していません。

再実行用：`npx tsc --noEmit`、`npm run lint`、`npx expo-doctor`。

当時はnpm ciのクリーン再現、iPhone実機、DB適用、RLS実接続、同時再送、実動画再生を再検証していません。自動テストスイートは未整備。`app/dev/supabase-check.tsx` は手動の開発用結合確認画面で、検証用DBに回答・進捗を書き込みます。

## GitHub公開時の確認（2026-12-18）

- ZIPに含まれていた既存の依存パッケージを使用し、TypeScript型チェック（tsc --noEmit）は終了コード0。
- ESLintはOS依存のunrs-resolverネイティブバインディング不足により中断。今回のLint成功は未確認。
- クリーンインストール、Expo Doctor、iPhone実機起動、Supabase接続、実動画の再生は今回未検証。
- 環境変数、Git履歴、依存ライブラリ、ローカル開発環境固有のファイルを除外し、公開用ソースのみ整理。

## 制限

- seedの動画URLはexample.comのダミー。動画成功や完成アプリとは扱わないでください。
- web.output=staticの元構成はWeb起動時にWASM／SSR localStorageエラーがあります。動作確認時の認証画像はWASM対応＋single出力の撮影専用設定で取得。撮影設定は同梱していません。
- 再送の要求IDは画面stateのため再起動後まで保持しません。
- VideoItemには再生エラー表示がありますが、専用再試行ボタンは見当たりません。
- Android対応、App Store公開、SNS、管理者画面は対象外。

## 公開用の整理方針

2026年10月1日に整理したソースコピーを基に公開しています。今回確認した最新版ZIPの実装ロジック、依存定義、ロックファイルと同一です。EAS owner/projectIdは除去し、実際の環境変数や既存リポジトリの履歴、依存ライブラリ、ローカルキャッシュ、個人・内部資料等は公開していません。公開用READMEと.gitignoreを調整しました。

## iPhoneでの手動確認

登録・ログイン／コース→動画→問題→解説→進捗／全問不正解でも初回全問回答で完了／再起動後の再開／通信失敗からの復帰／2利用者の履歴分離／同一要求ID再送と別IDでの再演習を検証用データで確認し、端末・OS・日付・結果を記録してください。
