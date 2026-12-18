# ClipLearning（クリップラーニング）

資格試験の学習者を対象に、学習開始の負担を減らすことを目的とするiPhone向けショート動画学習アプリの試作です。60〜90秒の動画によるインプットと直後の問題演習を組み合わせる学習体験を設計しました。2026年8月にMVPの機能実装を完了し、9月まで修正を行いました。認証、教材取得、動画進捗、回答提出、解説、再開導線の実装を含みます。公開版は学習体験のMVPとして、動画・音声コンテンツの代わりに開発用のサンプル教材と仮の動画URLを用います。

このリポジトリは就職活動・学習用に整理したソースコードの公開版です。iPhone向けMVPの開発・動作確認を目的としています。

## 技術スタック

- React Native / Expo（SDK 54）/ TypeScript / Expo Router
- expo-video：動画の再生・再生進捗の取得
- Supabase：PostgreSQL、Authentication、RLS、RPC
- Cloudflare Stream：動画配信を想定した構成（開発用の仮URLを使用）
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

既存node_modulesを使って型チェック（終了コード0）、ESLint（エラー0件・警告1件：lib/supabase.ts:29）、Expo Doctor（18項目中17項目成功）を確認しました。Expo Doctorからの更新推奨はexpo 54.0.37系、expo-constants 18.0.14系です。再現性のため当時の依存バージョンを維持しています。

再実行用：`npx tsc --noEmit`、`npm run lint`、`npx expo-doctor`。

上記は当時の静的チェック結果です。実機・データベース接続・動画再生などは下記の手動確認手順を使用します。`app/dev/supabase-check.tsx` は開発用の手動結合確認画面で、検証用DBに回答・進捗を書き込みます。自動テストスイートの整備は追加検証項目です。

## GitHub公開時の確認（2026-12-18）

- ZIPに含まれていた既存の依存パッケージを使用し、TypeScript型チェック（tsc --noEmit）は終了コード0。
- 公開時の確認対象は既存依存パッケージでの型チェックと公開用ファイルの整理です。
- 追加確認項目：クリーンインストール、Expo Doctor、iPhone実機起動、Supabase接続、実動画再生、ESLint（再実行にはOSに対応するunrs-resolverネイティブバインディングが必要）。
- 環境変数、Git履歴、依存ライブラリ、ローカル開発環境固有のファイルを除外し、公開用ソースのみ整理。

## 動作環境と実演範囲

- 教材のseedデータにはexample.comの仮URLを使用しています。動画再生の検証は使用権限のある再生URLを設定して行います。
- iPhone向けアプリを対象とした構成です。Web用static出力ではWASM／SSR localStorageへの対応が必要です。認証の参考画像はWASM対応・single出力の撮影専用設定で取得しました（公開版は元構成を収録）。
- 回答の再送要求IDは画面stateで管理し、アプリ起動中の再送に対応します。動画の再生状況やエラーを表示します。専用再試行操作・再起動後の要求ID保持は拡張項目です。
- iPhone向けMVPに焦点を当て、Android対応、App Store公開、SNS、管理者画面は今後の検討範囲です。

## 公開用の整理方針

2026年10月1日に整理したソースコピーを基に公開しています。今回確認した最新版ZIPの実装ロジック、依存定義、ロックファイルと同一です。EAS owner/projectIdは除去し、実際の環境変数や既存リポジトリの履歴、依存ライブラリ、ローカルキャッシュ、個人・内部資料等は公開していません。公開用READMEと.gitignoreを調整しました。

## iPhoneでの手動確認

登録・ログイン／コース→動画→問題→解説→進捗／全問不正解でも初回全問回答で完了／再起動後の再開／通信失敗からの復帰／2利用者の履歴分離／同一要求ID再送と別IDでの再演習を検証用データで確認し、端末・OS・日付・結果を記録してください。
