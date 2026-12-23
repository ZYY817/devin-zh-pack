#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inspectTarget, detectDevin } from '../detect/index.mjs';
import { extractToDir, extractEnglish } from '../extract/index.mjs';
import { translateResources, loadOverrides, loadGlossary } from '../translate/index.mjs';
import { buildPackage, ZH_LOCALE, PATCH_MARKER } from '../build/index.mjs';
import { installPack, restorePack, currentState } from '../install/index.mjs';
import { validateResources } from '../verify/index.mjs';
import { diffResources } from '../diff/index.mjs';
import { findNlsCaches, scanNlsFile, applyNlsTranslations } from '../nls/index.mjs';
import { exists, readJson, writeJson } from '../lib/fs.mjs';
import { flattenResources, mapResourceStrings } from '../resources/index.mjs';
import { chooseResourceBaseline } from '../resources/baseline.mjs';
import { extractPlaceholders } from '../translate/protect.mjs';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RESOURCES_DIR = path.join(PROJECT_ROOT, 'resources');
const VERSIONS_DIR = path.join(RESOURCES_DIR, 'versions');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');

const args = process.argv.slice(2);
const command = args[0] ?? 'help';

function opt(name, fallback = undefined) {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const v = args[i + 1];
  return v && !v.startsWith('--') ? v : true;
}
const has = (name) => args.includes(`--${name}`);

function versionDir(version) {
  return path.join(VERSIONS_DIR, version);
}

// Build against the pristine host chunk even when the currently installed
// chunk is already patched. Otherwise patch-plan.originalSha256 would describe
// the patched file and reinstalling after a rollback would incorrectly fail.
function originalHostSource(target) {
  const source = target.hostChunkSource ?? (target.hostChunk ? fs.readFileSync(target.hostChunk, 'utf8') : null);
  if (!source) throw new Error('未找到 host chunk');
  if (!source.includes(PATCH_MARKER)) return source;
  const state = currentState(target.hostDir);
  if (state?.backupFile && exists(state.backupFile)) {
    const backup = fs.readFileSync(state.backupFile, 'utf8');
    if (!backup.includes(PATCH_MARKER)) {
      console.log('  （host chunk 已是补丁版，构建改用备份中的原始文件）');
      return backup;
    }
  }
  throw new Error('host chunk 已是补丁版但找不到原始备份，无法构建。请先还原。');
}

// NLS 词典：发布版放 resources/；开发期 work/ 里的新产物优先。
function nlsDictPath() {
  const dev = path.join(PROJECT_ROOT, 'work', 'nls-translations.json');
  const rel = path.join(RESOURCES_DIR, 'nls-translations.json');
  return exists(dev) ? dev : rel;
}

function resolveVersion() {
  const v = opt('version');
  if (v) return v;
  const target = inspectTarget(opt('root'));
  return target.version;
}

const HELP = `devin-zh-pack — Devin 非官方中文语言包

用法: node src/cli/index.mjs <命令> [选项]

  doctor                          检测 Devin 安装、host chunk、中文包安装状态
  extract [--root DIR]            提取英文 i18next 资源到 resources/versions/<ver>/
  translate [选项]                生成 zh-CN 资源
      --provider NAME             echo|auto|google-clients5|google-free|mymemory|libretranslate|openai（翻译默认 echo；同步/修复默认 auto）
      --endpoint URL              libretranslate/openai base url
      --api-key KEY               provider key（openai 也读 OPENAI_API_KEY）
      --model NAME                openai 模型名
      --limit N                   只翻译前 N 条（POC 用）
      --batch N                   每批条数（默认 25）
      --delay-ms N                批次间隔（默认 400）
  diff --from V1 --to V2          对比两个版本的英文资源差异
  sync [选项]                    重新提取当前英文资源：保留原文未变的旧译文，只翻译新增/变化条目
  build [--version V]             构建 zh-CN chunk + 补丁产物到 dist/<ver>/
  install [--version V] [--yes]   安装中文包（默认 dry-run，--yes 才真正写入）
  restore [--version V] [--yes]   还原补丁（默认 dry-run）
  verify [--version V]            校验中文资源完整性（key/占位符/标签/覆盖率）
  repair-untranslated [选项]      重新机翻仍为英文的条目，修复历史翻译记忆污染
  update [--yes] [--skip-sync]    升级后一键适配：同步翻译 → 重建 → 安装 webapp 补丁 + 同步/安装 NLS 补丁
  collect-missing --file JSON     将 missing 收集结果（英文数组）并入 dom-fallback 词典待翻译
  nls-scan                        扫描 VS Code NLS 缓存中仍为英文的条目数
  nls-sync [选项]                 用 provider 补最新 NLS 缓存缺失的英文条目词典
  nls-apply [--file JSON] [--yes] 将译文词典（en->zh 对象）应用到 NLS 缓存（默认 dry-run）
  nls-restore [--yes]             还原 NLS 缓存备份

示例:
  node src/cli/index.mjs doctor
  node src/cli/index.mjs extract
  node src/cli/index.mjs translate --provider openai --model deepseek-chat --limit 200
  node src/cli/index.mjs build
  node src/cli/index.mjs install --yes
  # 安装后完全重启 Devin 即为中文界面
`;

async function main() {
  switch (command) {
    case 'help': case '--help': case '-h': {
      console.log(HELP);
      return;
    }

    case 'doctor': {
      const t = inspectTarget(opt('root'));
      console.log(`Devin 版本: ${t.version}`);
      console.log(`安装目录: ${t.devinRoot}`);
      console.log(`host chunk: ${t.hostChunk ?? '未找到'}`);
      if (t.exportsInfo) {
        console.log(`导出别名: initLocales=${t.exportsInfo.initLocales} langs=${t.exportsInfo.languageList} getLocale=${t.exportsInfo.getLocale} persist=${t.exportsInfo.persistLocale}`);
      }
      if ((t.hostChunks || []).length > 1) {
        console.log(`⚠ 检测到 ${t.hostChunks.length} 个含语言注册表的 chunk——当前仅补丁第一个，其他模式窗口可能仍为英文`);
      }
      const state = currentState(t.hostDir);
      console.log(`中文包状态: ${state ? `已安装 (${state.locale} @ ${state.installedAt})` : '未安装'}`);
      const vd = versionDir(t.version);
      console.log(`资源目录: ${vd}`);
      for (const f of ['en.translation.json', 'zh-CN.translation.json', 'en.review.json', 'zh-CN.review.json']) {
        console.log(`  ${f}: ${exists(path.join(vd, f)) ? '✓' : '✗'}`);
      }
      console.log(`
语言说明: 中文已设为默认，重启即生效。如需切回英文: localStorage.setItem('devin-language','en')`);
      return;
    }

    case 'extract': {
      const { versionDir: vd, target, translation, review } = extractToDir(opt('root'), VERSIONS_DIR);
      console.log(`已提取 Devin ${target.version} → ${vd}`);
      console.log(`  translation: ${Object.keys(flattenResources(translation)).length} 条`);
      console.log(`  review:      ${Object.keys(flattenResources(review)).length} 条`);
      return;
    }

    case 'translate': {
      const version = resolveVersion();
      const vd = versionDir(version);
      const provider = opt('provider', 'echo');
      const limit = opt('limit') ? Number(opt('limit')) : null;
      const providerOpts = {
        endpoint: opt('endpoint'),
        apiKey: opt('api-key'),
        model: opt('model'),
        baseUrl: opt('base-url'),
      };
      for (const ns of ['translation', 'review']) {
        const enFile = path.join(vd, `en.${ns}.json`);
        const zhFile = path.join(vd, `zh-CN.${ns}.json`);
        if (!exists(enFile)) { console.error(`缺少 ${enFile}，请先 extract`); process.exit(1); }
        const en = readJson(enFile);
        // 已存在的译文按 key 保留，只补缺失/仍为英文的条目
        const existing = exists(zhFile) ? flattenResources(readJson(zhFile)) : {};
        const enFlat = flattenResources(en);
        const gaps = {};
        for (const [k, v] of Object.entries(enFlat)) {
          const cur = existing[k];
          if (typeof v === 'string' && (!cur || cur === v || /⟦\d+⟧/.test(cur))) gaps[k] = v;
        }
        console.log(`\n[${ns}] 共 ${Object.keys(enFlat).length} 条，待翻译 ${Object.keys(gaps).length} 条`);
        const { translated, stats } = await translateResources(en, {
          namespace: ns,
          providerName: provider,
          providerOpts,
          resourcesDir: RESOURCES_DIR,
          batchSize: Number(opt('batch', 25)),
          delayMs: Number(opt('delay-ms', 400)),
          limit,
          onProgress: ({ done, pending }) => process.stdout.write(`\r  provider 进度 ${done}/${pending}   `),
        });
        // merge: existing manual/zh entries keep priority over fresh provider output for non-gap keys
        const mergedFlat = { ...flattenResources(translated) };
        for (const [k, v] of Object.entries(existing)) {
          if (k in enFlat && !(k in gaps)) mergedFlat[k] = v;
        }
        const merged = rebuild(en, mergedFlat);
        fs.writeFileSync(zhFile, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
        console.log(`\n  完成 → ${zhFile}（保留旧版兼容 key ${legacyOnlyCount} 条）`);
        console.log(`  统计: override=${stats.override} dictionary=${stats.dictionary} memory=${stats.memory} provider=${stats.provider} untranslated=${stats.untranslated}`);
      }
      return;
    }

    case 'sync': {
      const provider = opt('provider', 'auto');
      const providerOpts = {
        endpoint: opt('endpoint'),
        apiKey: opt('api-key'),
        model: opt('model'),
        baseUrl: opt('base-url'),
      };
      const { target, translation: currentTranslation, review: currentReview } = extractEnglish(opt('root'));
      const vd = versionDir(target.version);
      console.log(`同步 Devin ${target.version} 资源 → ${vd}`);
      const sources = { translation: currentTranslation, review: currentReview };
      for (const ns of ['translation', 'review']) {
        const en = sources[ns];
        const enFlat = flattenResources(en);
        const enFile = path.join(vd, `en.${ns}.json`);
        const zhFile = path.join(vd, `zh-CN.${ns}.json`);
        const baseline = chooseResourceBaseline(VERSIONS_DIR, target.version, ns);
        if (baseline.reusedFrom) console.log(`  复用 ${path.basename(baseline.reusedFrom)} 的旧版译文基线`);
        const baselineEnFile = path.join(baseline.dir, `en.${ns}.json`);
        const baselineZhFile = path.join(baseline.dir, `zh-CN.${ns}.json`);
        const oldZhTree = exists(baselineZhFile) ? readJson(baselineZhFile) : {};
        const oldEn = exists(baselineEnFile) ? flattenResources(readJson(baselineEnFile)) : {};
        const oldZh = flattenResources(oldZhTree);
        const reusable = {};
        const gaps = {};
        for (const [key, value] of Object.entries(enFlat)) {
          if (typeof value !== 'string') continue;
          const previousZh = oldZh[key];
          const prose = value
            .replace(/\{\{[^{}]+\}\}/g, ' ')
            .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
            .replace(/https?:\/\/\S+/g, ' ');
          const englishPassthrough = previousZh === value && /[A-Za-z]{2,}/.test(prose);
          if (oldEn[key] === value && typeof previousZh === 'string' && !previousZh.includes('⟦') && !englishPassthrough) {
            reusable[key] = previousZh;
          } else {
            gaps[key] = value;
          }
        }
        console.log(`[${ns}] 共 ${Object.keys(enFlat).length} 条；复用 ${Object.keys(reusable).length} 条，待翻译 ${Object.keys(gaps).length} 条`);
        const { translated, stats } = await translateResources(gaps, {
          namespace: ns,
          providerName: provider,
          providerOpts,
          resourcesDir: RESOURCES_DIR,
          batchSize: Number(opt('batch', 25)),
          delayMs: Number(opt('delay-ms', 400)),
          onProgress: ({ done, pending }) => process.stdout.write(`\r  provider 进度 ${done}/${pending}   `),
        });
        const translatedFlat = flattenResources(translated);
        const mergedFlat = {};
        for (const [key, value] of Object.entries(enFlat)) {
          if (typeof value !== 'string') { mergedFlat[key] = value; continue; }
          mergedFlat[key] = reusable[key] || translatedFlat[key] || value;
        }
        const overrides = loadOverrides(RESOURCES_DIR, ns);
        for (const [key, value] of Object.entries(overrides)) {
          if (key in mergedFlat) mergedFlat[key] = value;
        }
        writeJson(enFile, en);
        const currentZh = rebuild(en, mergedFlat);
        const legacyOnlyCount = Object.keys(oldZh).filter((key) => !(key in enFlat) && typeof oldZh[key] === 'string').length;
        const compatibleZh = mergeMissingBranches(currentZh, oldZhTree);
        writeJson(zhFile, compatibleZh);
        console.log(`\n  完成 → ${zhFile}（保留旧版兼容 key ${legacyOnlyCount} 条）`);
        console.log(`  统计: override=${stats.override} dictionary=${stats.dictionary} memory=${stats.memory} provider=${stats.provider} untranslated=${stats.untranslated}`);
      }
      writeJson(path.join(vd, 'manifest.json'), {
        devinVersion: target.version,
        devinRoot: target.devinRoot,
        hostChunk: target.hostChunk ? path.basename(target.hostChunk) : null,
        extractedAt: new Date().toISOString(),
        translationStringCount: Object.keys(flattenResources(currentTranslation)).length,
        reviewStringCount: Object.keys(flattenResources(currentReview)).length,
      });
      return;
    }

    case 'diff': {
      const from = opt('from');
      const to = opt('to');
      if (!from || !to) { console.error('diff 需要 --from 和 --to'); process.exit(1); }
      for (const ns of ['translation', 'review']) {
        const a = readJson(path.join(versionDir(from), `en.${ns}.json`));
        const b = readJson(path.join(versionDir(to), `en.${ns}.json`));
        const d = diffResources(a, b);
        console.log(`[${ns}] +${d.added.length} 新增, ~${d.changed.length} 变化, -${d.removed.length} 删除`);
        const sample = [...d.added, ...d.changed].slice(0, 20);
        for (const k of sample) console.log(`    ${k}`);
      }
      return;
    }

    case 'build': {
      const version = resolveVersion();
      const t = detectDevin(opt('root'));
      const vd = versionDir(version);
      const outDir = path.join(DIST_DIR, version);
      const { plan } = buildPackage({ versionDir: vd, hostSource: originalHostSource(t), outDir });
      console.log(`已构建 → ${outDir}`);
      console.log(`  需要补丁: ${plan.needsPatch}  preload=${plan.loaderNames.preloadFn} mapDeps=${plan.loaderNames.mapDeps} defaultLocale=${plan.defaultLocalePatched} localOnly=${plan.localOnlyLocalePatched}`);
      return;
    }

    case 'install': {
      const version = resolveVersion();
      const t = detectDevin(opt('root'));
      if (version !== t.version) {
        console.error(`版本不匹配：目标 Devin 是 ${t.version}，但请求安装 ${version} 的包。`);
        process.exit(1);
      }
      const distDir = path.join(DIST_DIR, version);
      if (!exists(path.join(distDir, 'patch-plan.json'))) {
        console.error(`缺少构建产物 ${distDir}——请先运行: node src/cli/index.mjs build`);
        process.exit(1);
      }
      const res = installPack({ target: t, distDir, yes: has('yes') });
      for (const a of res.actions) console.log(`  ${res.dryRun ? '[dry-run] ' : ''}${a}`);
      if (res.dryRun) console.log('\n确认无误后加 --yes 执行。');
      else console.log('\n安装完成。完全重启 Devin 后界面即为中文（默认语言已内嵌，无需手动设置）。');
      return;
    }

    case 'restore': {
      const t = detectDevin(opt('root'));
      const res = restorePack({ target: t, yes: has('yes') });
      if (res.reason) {
        (res.fatal ? console.error : console.log)(res.reason);
        if (res.fatal) process.exitCode = 1;
        return;
      }
      for (const a of res.actions) console.log(`  ${res.dryRun ? '[dry-run] ' : ''}${a}`);
      if (res.dryRun) console.log('\n确认无误后加 --yes 执行。');
      else console.log('\n已还原。');
      return;
    }

    case 'repair-untranslated': {
      const version = resolveVersion();
      const vd = versionDir(version);
      const provider = opt('provider', 'auto');
      const providerOpts = {
        endpoint: opt('endpoint'),
        apiKey: opt('api-key'),
        model: opt('model'),
        baseUrl: opt('base-url'),
      };
      const memoryFile = path.join(RESOURCES_DIR, 'translation-memory.json');
      const tags = (text) => (text.match(/<\/?[A-Za-z][^>]*>/g) || []).map((tag) => tag.replace(/\s+\S+=("[^"]*"|'[^']*'|\S+)/g, '')).sort().join('|');
      for (const ns of ['translation', 'review']) {
        const enFile = path.join(vd, `en.${ns}.json`);
        const zhFile = path.join(vd, `zh-CN.${ns}.json`);
        if (!exists(enFile) || !exists(zhFile)) continue;
        const enFlat = flattenResources(readJson(enFile));
        const zh = readJson(zhFile);
        const zhFlat = flattenResources(zh);
        const memoryDoc = exists(memoryFile) ? readJson(memoryFile) : { version: 1, locale: 'zh-CN', entries: {} };
        memoryDoc.entries = memoryDoc.entries || {};
        const candidates = Object.keys(enFlat).filter((key) => {
          const source = enFlat[key];
          return typeof source === 'string' && zhFlat[key] === source && /[A-Za-z]{2,}/.test(source);
        });
        if (!candidates.length) { console.log(`[${ns}] 没有仍为英文的条目`); continue; }
        for (const key of candidates) {
          const source = enFlat[key];
          if (memoryDoc.entries[source] === source) delete memoryDoc.entries[source];
        }
        writeJson(memoryFile, memoryDoc);
        const input = Object.fromEntries(candidates.map((key) => [key, enFlat[key]]));
        console.log(`[${ns}] 重翻仍为英文的 ${candidates.length} 条`);
        const { translated, stats } = await translateResources(input, {
          namespace: ns,
          providerName: provider,
          providerOpts,
          resourcesDir: RESOURCES_DIR,
          batchSize: Number(opt('batch', 20)),
          delayMs: Number(opt('delay-ms', 150)),
          onProgress: ({ done, pending }) => process.stdout.write(`\r  provider 进度 ${done}/${pending}   `),
        });
        const outFlat = flattenResources(translated);
        const updates = {};
        let rejected = 0;
        let unchanged = 0;
        for (const key of candidates) {
          const source = enFlat[key];
          const target = outFlat[key];
          if (!target || target === source || target.includes('⟦')) { unchanged++; continue; }
          if (extractPlaceholders(source).sort().join('|') !== extractPlaceholders(target).sort().join('|')) { rejected++; continue; }
          if (tags(source) !== tags(target)) { rejected++; continue; }
          updates[key] = target;
        }
        const repaired = mapResourceStrings(zh, (value, key) => updates[key] ?? value);
        writeJson(zhFile, repaired);
        console.log(`\n  修复 ${Object.keys(updates).length} 条；保持英文 ${unchanged} 条；不安全拒绝 ${rejected} 条`);
        console.log(`  统计: override=${stats.override} dictionary=${stats.dictionary} memory=${stats.memory} provider=${stats.provider} untranslated=${stats.untranslated}`);
      }
      return;
    }

    case 'verify': {
      const version = resolveVersion();
      const vd = versionDir(version);
      let allOk = true;
      for (const ns of ['translation', 'review']) {
        const en = readJson(path.join(vd, `en.${ns}.json`));
        const zhFile = path.join(vd, `zh-CN.${ns}.json`);
        if (!exists(zhFile)) { console.log(`[${ns}] 缺少 zh-CN 文件`); allOk = false; continue; }
        const report = validateResources(en, readJson(zhFile));
        console.log(`[${ns}] 覆盖率 ${(report.coverage * 100).toFixed(1)}% (${report.translatedCount}/${report.total})`);
        console.log(`  missingKeys=${report.missingKeys.length} extraKeys=${report.extraKeys.length} placeholderMismatch=${report.placeholderMismatch.length} tagMismatch=${report.tagMismatch.length} untranslated=${report.untranslatedCount}`);
        if (report.placeholderMismatch.length) console.log('  占位符问题:', report.placeholderMismatch.slice(0, 5));
        if (report.tagMismatch.length) console.log('  标签问题:', report.tagMismatch.slice(0, 5));
        if (report.untranslatedSamples.length) console.log('  未翻译示例:', report.untranslatedSamples.slice(0, 10));
        if (!report.ok) allOk = false;
      }
      process.exitCode = allOk ? 0 : 1;
      return;
    }

    case 'update': {
      // 升级后一键重放：重建 dist → 安装 webapp 补丁 → 重放 NLS 补丁。
      const t = detectDevin(opt('root'));
      const vd = versionDir(t.version);
      console.log(`Devin 版本: ${t.version}`);
      if (!exists(path.join(vd, 'zh-CN.translation.json'))) {
        console.log(`当前版本暂无中文资源，将由 sync 复用最新旧版译文基线并创建 ${t.version} 资源。`);
      }
      const dry = !has('yes');
      console.log(dry ? '[dry-run] 将执行: sync → build → install → nls-sync → nls-apply' : '执行: sync → build → install → nls-sync → nls-apply');
      if (dry) return;
      if (!has('skip-sync')) {
        const syncArgs = [process.argv[1], 'sync', '--provider', String(opt('provider', 'auto'))];
        for (const name of ['batch', 'delay-ms', 'endpoint', 'api-key', 'model', 'base-url', 'root']) {
          const value = opt(name);
          if (value !== undefined && value !== true) syncArgs.push(`--${name}`, String(value));
        }
        const syncRun = spawnSync(process.execPath, syncArgs, { stdio: 'inherit' });
        if (syncRun.error) throw syncRun.error;
        if (syncRun.status !== 0) {
          process.exitCode = syncRun.status ?? 1;
          return;
        }
      }
      const { buildPackage: bp } = await import('../build/index.mjs');
      const outDir = path.join(DIST_DIR, t.version);
      const hostSource = originalHostSource(t);
      const pkg = bp({ versionDir: vd, hostSource, outDir, resourcesDir: RESOURCES_DIR });
      console.log(`build → ${outDir}（补丁=${pkg.plan.needsPatch}）`);
      const res = installPack({ target: t, distDir: outDir, yes: true });
      for (const a of res.actions) console.log(`  ${a}`);
      if (!has('skip-nls-sync')) {
        const nlsSyncArgs = [process.argv[1], 'nls-sync', '--provider', String(opt('provider', 'auto'))];
        for (const name of ['batch', 'delay-ms', 'endpoint', 'api-key', 'model', 'base-url']) {
          const value = opt(name);
          if (value !== undefined && value !== true) nlsSyncArgs.push(`--${name}`, String(value));
        }
        const nlsSyncRun = spawnSync(process.execPath, nlsSyncArgs, { stdio: 'inherit' });
        if (nlsSyncRun.error) throw nlsSyncRun.error;
        if (nlsSyncRun.status !== 0) {
          process.exitCode = nlsSyncRun.status ?? 1;
          return;
        }
      }
      const nlsFile = nlsDictPath();
      if (exists(nlsFile)) {
        const dict = readJson(nlsFile);
        for (const c of findNlsCaches()) {
          const r = applyNlsTranslations(c.file, dict);
          console.log(`  [${c.locale}] NLS 应用 ${r.applied} 条（不安全跳过=${r.skippedUnsafe}）`);
        }
      } else {
        console.log('  （无 NLS 词典，跳过 NLS 层）');
      }
      console.log('\n完成。完全重启 Devin 生效。');
      return;
    }

    case 'collect-missing': {
      const f = opt('file');
      if (!f || !exists(f)) { console.error('用法: collect-missing --file <missing.json>（值为英文串数组）'); process.exitCode = 1; return; }
      const arr = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (!Array.isArray(arr)) { console.error('文件内容应为英文串数组'); process.exitCode = 1; return; }
      const dictFile = path.join(RESOURCES_DIR, 'dom-fallback.json');
      const d = readJson(dictFile);
      d.pending = d.pending || {};
      let added = 0;
      for (const s of arr) {
        if (typeof s === 'string' && s.trim() && !(s in d.entries) && !(s in (d.annotate || {})) && !(s in d.pending)) {
          d.pending[s] = null;
          added++;
        }
      }
      fs.writeFileSync(dictFile, JSON.stringify(d, null, 2));
      console.log(`并入 ${added} 条到 dom-fallback.json 的 pending 区（待翻译后移入 entries）`);
      return;
    }

    case 'nls-sync': {
      const caches = findNlsCaches();
      if (!caches.length) { console.log('未发现 clp NLS 缓存。'); return; }
      const latest = caches
        .map((c) => ({ ...c, mtimeMs: fs.statSync(c.file).mtimeMs }))
        .sort((a, b) => b.mtimeMs - a.mtimeMs)[0];
      const arr = JSON.parse(fs.readFileSync(latest.file, 'utf8'));
      const hasHan = (text) => /[一-鿿]/.test(text);
      const uniqueEnglish = [...new Set(arr.filter((text) => typeof text === 'string' && text.length > 2 && /[A-Za-z]{3,}/.test(text) && !hasHan(text)))];
      const dictFile = path.join(RESOURCES_DIR, 'nls-translations.json');
      const dict = exists(dictFile) ? readJson(dictFile) : {};
      const missing = uniqueEnglish.filter((text) => !(text in dict));
      console.log(`最新 NLS 缓存: ${latest.file}`);
      console.log(`唯一英文 ${uniqueEnglish.length} 条，词典已覆盖 ${uniqueEnglish.length - missing.length} 条，待翻译 ${missing.length} 条`);
      if (!missing.length) return;
      const input = Object.fromEntries(missing.map((text) => [text, text]));
      const provider = opt('provider', 'auto');
      const { translated, stats } = await translateResources(input, {
        namespace: 'nls',
        providerName: provider,
        providerOpts: {
          endpoint: opt('endpoint'),
          apiKey: opt('api-key'),
          model: opt('model'),
          baseUrl: opt('base-url'),
        },
        resourcesDir: RESOURCES_DIR,
        batchSize: Number(opt('batch', 20)),
        delayMs: Number(opt('delay-ms', 150)),
        onProgress: ({ done, pending }) => process.stdout.write(`\r  provider 进度 ${done}/${pending}   `),
      });
      const translatedFlat = flattenResources(translated);
      const placeholders = (text) => (text.match(/\{\d+\}/g) || []).sort().join('|');
      let added = 0;
      let unsafe = 0;
      let empty = 0;
      for (const source of missing) {
        const zh = translatedFlat[source];
        if (!zh || !zh.trim() || zh.includes('⟦')) { empty++; continue; }
        if (placeholders(source) !== placeholders(zh)) { unsafe++; continue; }
        if (/&&\w?/.test(source) && !/&&\w?/.test(zh)) { unsafe++; continue; }
        dict[source] = zh;
        added++;
      }
      fs.writeFileSync(dictFile, JSON.stringify(dict) + String.fromCharCode(10), 'utf8');
      console.log(String.fromCharCode(10) + `写入 ${added} 条 → ${dictFile}（跳过 empty=${empty} unsafe=${unsafe}）`);
      console.log(`统计: override=${stats.override} dictionary=${stats.dictionary} memory=${stats.memory} provider=${stats.provider} untranslated=${stats.untranslated}`);
      return;
    }

    case 'nls-scan': {
      const caches = findNlsCaches();
      if (!caches.length) { console.log('未发现 clp NLS 缓存（未装 zh 语言包或首次启动前）。'); return; }
      for (const c of caches) {
        const s = scanNlsFile(c.file);
        console.log(`[${c.locale}] ${c.file}\n  total=${s.total} 仍英文=${s.english}`);
      }
      return;
    }

    case 'nls-apply': {
      const file = opt('file') || nlsDictPath();
      if (!exists(file)) { console.error(`缺少译文文件: ${file}`); process.exitCode = 1; return; }
      const dict = readJson(file);
      const caches = findNlsCaches();
      if (!caches.length) { console.log('未发现 clp NLS 缓存。'); return; }
      const dry = !has('yes');
      for (const c of caches) {
        if (dry) {
          const s = scanNlsFile(c.file);
          const wouldApply = Object.keys(dict).length; // 粗略
          console.log(`[dry-run] [${c.locale}] ${c.file}\n  仍英文=${s.english} 词典条数=${wouldApply}`);
        } else {
          const r = applyNlsTranslations(c.file, dict);
          console.log(`[${c.locale}] 应用 ${r.applied} 条（跳过不一致=${r.skippedMismatch ?? 0} 不安全=${r.skippedUnsafe}）`);
        }
      }
      if (dry) console.log('\n确认后加 --yes 执行（会先备份到 clp/.devin-zh-backup/）。');
      return;
    }

    case 'nls-restore': {
      const backupDir = path.join(os.homedir(), 'AppData', 'Roaming', 'Devin', 'clp', '.devin-zh-backup');
      const caches = findNlsCaches();
      const dry = !has('yes');
      for (const c of caches) {
        const bak = path.join(backupDir, `${path.basename(path.dirname(c.file))}-nls.messages.json`);
        if (!exists(bak)) { console.log(`[${c.locale}] 无备份，跳过`); continue; }
        console.log(`${dry ? '[dry-run] ' : ''}还原 ${c.file} <- ${bak}`);
        if (!dry) fs.copyFileSync(bak, c.file);
      }
      return;
    }

    default: {
      console.error(`未知命令: ${command}\n\n${HELP}`);
      process.exitCode = 1;
    }
  }
}

// Merge legacy-only branches back into the current zh resource tree. Devin
// sometimes changes the host bundle without bumping package.json's version;
// keeping old keys as a superset lets the same zh-CN resource continue to
// serve the previous bundle while adding keys required by the current one.
function mergeMissingBranches(current, legacy) {
  if (Array.isArray(current) && Array.isArray(legacy)) {
    const out = current.slice();
    for (let i = 0; i < legacy.length; i++) {
      if (i in legacy) out[i] = i in out ? mergeMissingBranches(out[i], legacy[i]) : legacy[i];
    }
    return out;
  }
  if (
    current && legacy && typeof current === 'object' && typeof legacy === 'object' &&
    !Array.isArray(current) && !Array.isArray(legacy)
  ) {
    const out = { ...current };
    for (const [key, value] of Object.entries(legacy)) {
      out[key] = key in out ? mergeMissingBranches(out[key], value) : value;
    }
    return out;
  }
  return current === undefined ? legacy : current;
}

// Rebuild a nested object shaped like `en`, replacing leaf strings by flat key.
function rebuild(en, flat) {
  const walk = (v, p) => {
    if (typeof v === 'string') return p in flat ? flat[p] : v;
    if (Array.isArray(v)) return v.map((item, i) => walk(item, `${p}[${i}]`));
    if (v && typeof v === 'object') {
      const o = {};
      for (const [k, c] of Object.entries(v)) o[k] = walk(c, p ? `${p}.${k}` : k);
      return o;
    }
    return v;
  };
  return walk(en, '');
}

main().catch((err) => {
  console.error(`错误: ${err.message}`);
  process.exitCode = 1;
});
