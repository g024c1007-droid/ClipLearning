-- ClipLearning MVP seed data.
-- This is development data only. Replace Cloudflare Stream values with
-- operator-managed public playback values before real device video testing.

insert into public.courses (
  id,
  title,
  description,
  thumbnail_url,
  category,
  sort_order,
  is_published
)
values (
  '10000000-0000-4000-8000-000000000001',
  '開発確認用 IT基礎コース',
  'ClipLearning MVPの縦切り確認用コースです。',
  null,
  'development',
  10,
  true
)
on conflict (id) do update
set
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

insert into public.units (
  id,
  course_id,
  title,
  description,
  sort_order,
  is_published
)
values (
  '11000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  '第1単元 コンピュータの基本',
  '短い動画と問題でIT基礎を確認します。',
  10,
  true
)
on conflict (id) do update
set
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

insert into public.lessons (
  id,
  unit_id,
  title,
  description,
  sort_order,
  is_published
)
values (
  '12000000-0000-4000-8000-000000000001',
  '11000000-0000-4000-8000-000000000001',
  'レッスン1 CPUとメモリ',
  'CPUとメモリの役割を確認します。',
  10,
  true
)
on conflict (id) do update
set
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

insert into public.videos (
  id,
  lesson_id,
  title,
  summary,
  stream_uid,
  playback_url,
  duration_seconds,
  sort_order,
  is_required,
  is_published
)
values
(
  '13000000-0000-4000-8000-000000000001',
  '12000000-0000-4000-8000-000000000001',
  'CPUの役割',
  'CPUは命令を処理する中心部品です。',
  'dev-cpu-role-stream-uid',
  'https://example.com/cloudflare-stream/dev-cpu-role.m3u8',
  75,
  10,
  true,
  true
),
(
  '13000000-0000-4000-8000-000000000002',
  '12000000-0000-4000-8000-000000000001',
  'メモリの役割',
  'メモリは処理中のデータを一時的に保持します。',
  'dev-memory-role-stream-uid',
  'https://example.com/cloudflare-stream/dev-memory-role.m3u8',
  80,
  20,
  true,
  true
)
on conflict (id) do update
set
  title = excluded.title,
  summary = excluded.summary,
  stream_uid = excluded.stream_uid,
  playback_url = excluded.playback_url,
  duration_seconds = excluded.duration_seconds,
  sort_order = excluded.sort_order,
  is_required = excluded.is_required,
  is_published = excluded.is_published;

insert into public.questions (
  id,
  lesson_id,
  question_text,
  explanation,
  sort_order,
  is_published
)
values
(
  '14000000-0000-4000-8000-000000000001',
  '12000000-0000-4000-8000-000000000001',
  'CPUの主な役割として最も適切なものはどれですか。',
  'CPUはプログラムの命令を解釈し、計算や制御を行います。',
  10,
  true
),
(
  '14000000-0000-4000-8000-000000000002',
  '12000000-0000-4000-8000-000000000001',
  'メモリの説明として最も適切なものはどれですか。',
  'メモリは処理中のデータやプログラムを一時的に保持します。',
  20,
  true
)
on conflict (id) do update
set
  question_text = excluded.question_text,
  explanation = excluded.explanation,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

insert into public.question_choices (
  id,
  question_id,
  choice_text,
  is_correct,
  explanation,
  sort_order
)
values
(
  '15000000-0000-4000-8000-000000000001',
  '14000000-0000-4000-8000-000000000001',
  '命令を処理し、計算や制御を行う。',
  true,
  '正解です。CPUはコンピュータ全体の処理を担当します。',
  10
),
(
  '15000000-0000-4000-8000-000000000002',
  '14000000-0000-4000-8000-000000000001',
  '画面に映像を表示するためだけの部品である。',
  false,
  '画面表示は主にGPUや表示装置の役割で、CPUの主目的ではありません。',
  20
),
(
  '15000000-0000-4000-8000-000000000003',
  '14000000-0000-4000-8000-000000000001',
  'データを長期間保存する。',
  false,
  '長期保存はSSDやHDDなどのストレージの役割です。',
  30
),
(
  '15000000-0000-4000-8000-000000000004',
  '14000000-0000-4000-8000-000000000001',
  'ネットワークの電波を発生させる。',
  false,
  'ネットワーク通信は通信モジュールやネットワーク機器が担当します。',
  40
),
(
  '15000000-0000-4000-8000-000000000005',
  '14000000-0000-4000-8000-000000000002',
  '処理中のデータを一時的に保持する。',
  true,
  '正解です。メモリは作業中のデータを一時的に置く場所です。',
  10
),
(
  '15000000-0000-4000-8000-000000000006',
  '14000000-0000-4000-8000-000000000002',
  '電源を切っても必ず全データを保持する。',
  false,
  '一般的なメインメモリは揮発性で、電源を切ると内容が失われます。',
  20
),
(
  '15000000-0000-4000-8000-000000000007',
  '14000000-0000-4000-8000-000000000002',
  'インターネット上の住所を管理する。',
  false,
  '住所管理はDNSなどの仕組みに関係します。メモリの説明ではありません。',
  30
),
(
  '15000000-0000-4000-8000-000000000008',
  '14000000-0000-4000-8000-000000000002',
  '動画ファイルだけを保存する専用装置である。',
  false,
  'メモリは動画専用ではなく、処理中のさまざまなデータを保持します。',
  40
)
on conflict (id) do update
set
  choice_text = excluded.choice_text,
  is_correct = excluded.is_correct,
  explanation = excluded.explanation,
  sort_order = excluded.sort_order;
