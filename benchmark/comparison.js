/**
 * No benchmarking is performed in this script, only the comparison of benchmark results.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { arch, cpus, platform, totalmem } from 'node:os';
import { env, exit } from 'node:process';

const isCI = !!env.GITHUB_ACTIONS;
const mode = process.argv[2] ?? 'all';

const scenarios = ['success', 'failure', 'balanced'];

const COMMENT_LIMIT = 65_536;

const latex = (color, value) =>
  '$' + '{' + `\\color{${color}}\\textsf{${value}}` + '}$';

const plain = (value) => `$\\textsf{${value}}$`;

const roundTo3 = (v) => Math.round(v * 1000) / 1000;

const formatTime = (mean, pokuMean) => {
  const rounded = roundTo3(mean);
  const time = `${rounded.toFixed(3)}s`;
  if (pokuMean === undefined)
    return `${plain(time)}<br>${latex('gray', '(baseline)')}`;
  const roundedPoku = roundTo3(pokuMean);
  const deltaMs = Math.round((rounded - roundedPoku) * 1000);
  if (deltaMs > 0)
    return `${plain(time)}<br>${latex('red', `(+${deltaMs}ms)`)}`;
  if (deltaMs < 0)
    return `${plain(time)}<br>${latex('green', `(-${Math.abs(deltaMs)}ms)`)}`;
  return plain(time);
};

const formatName = ({ icon, title }) => `${icon} ${title}`;

const formatDuration = ({ mean, stddev }) =>
  `${(mean * 1000).toFixed(1)} ms ± ${(stddev * 1000).toFixed(1)}`;

const formatMemory = ({ mean }) => `${(mean / 1024 ** 2).toFixed(1)} MiB`;

const formatDifference = (time, pokuTime) => {
  const isFaster = pokuTime.mean < time.mean;
  const ratio = isFaster
    ? time.mean / pokuTime.mean
    : pokuTime.mean / time.mean;
  const rounded = ratio.toFixed(1);

  if (rounded === '1.0') return 'similar';

  return `${rounded}x ${isFaster ? 'faster' : 'slower'}`;
};

const formatComparison = ({ scenario, other, poku }) => {
  const { time_wall_clock: time, memory_peak_resident: memory } = other.summary;
  const { time_wall_clock: pokuTime, memory_peak_resident: pokuMemory } =
    poku.summary;

  return [
    scenario,
    formatDuration(time),
    formatDuration(pokuTime),
    formatDifference(time, pokuTime),
    formatMemory(memory),
    formatMemory(pokuMemory),
  ].join(' | ');
};

const formatRunnerRows = ({ runner, comparisons }) => {
  const { icon, title, repository } = runner;

  return comparisons.map((comparison, index) => {
    const name = index === 0 ? ` ${icon} [**${title}**](${repository})` : '';

    return `|${name} | ${formatComparison(comparison)} |`;
  });
};

const getCommands = ({ comparisons }) =>
  comparisons.flatMap(({ scenario, other, poku }) =>
    [other, poku].map(({ command }) =>
      command.replace(`/${scenario}/`, '/<scenario>/')
    )
  );

const getDetails = async ({ name, label }, runnerResults) => {
  const description = await readFile(`./descriptions/${name}.md`, 'utf-8');

  return [
    `### ${label}`,
    '',
    description,
    '| Runner | Scenario | Time | 🐷 Poku | 🐷 Poku is | Memory | 🐷 Poku |',
    '| :--- | :--- | ---: | ---: | :--- | ---: | ---: |',
    ...runnerResults.flatMap(formatRunnerRows),
    '',
    '<details>',
    '<summary>See commands</summary>',
    '',
    '```sh',
    ...new Set(runnerResults.flatMap(getCommands)),
    '```',
    '',
    '</details>',
    '',
  ].join('\n');
};

const getExitFailure = (name, scenario, { measurements }) => {
  const shouldPass = scenario === 'success';
  const exitCodes = [
    ...new Set(measurements.map(({ exit_code }) => exit_code)),
  ];

  if (exitCodes.every((exitCode) => (exitCode === 0) === shouldPass)) return;

  return `${scenario}: ${name} should exit with ${shouldPass ? '0' : 'an error code'} in every run, but exited with ${exitCodes.join(', ')}.`;
};

const getExitFailures = ({ label }, runnerResults) =>
  runnerResults
    .flatMap(({ runner, comparisons }) =>
      comparisons.flatMap(({ scenario, other, poku }) => [
        getExitFailure(formatName(runner), scenario, other),
        getExitFailure(`🐷 Poku beside ${formatName(runner)}`, scenario, poku),
      ])
    )
    .filter((failure) => failure !== undefined)
    .map((failure) => `${label}, ${failure}`);

const getRatioFailures = (runnerResults) =>
  runnerResults
    .filter(
      ({ runner, avgRatio }) =>
        runner.expectedRatio && avgRatio < runner.expectedRatio
    )
    .map(
      ({ runner, avgRatio }) =>
        `${formatName(runner)} failed benchmark: ${avgRatio.toFixed(2)}x < ${runner.expectedRatio}x.`
    );

const getCategoryData = async (resultsDir, runners) => {
  let pokuMeanSum = 0;
  let pokuSha = '';
  let pokuCollected = false;

  const runnerResults = [];

  for (const runner of runners) {
    let otherMeanSum = 0;
    let ratioSum = 0;

    const comparisons = [];

    for (const scenario of scenarios) {
      const raw = await readFile(
        `./results/${resultsDir}/${scenario}/${runner.name}.json`,
        'utf-8'
      );
      const { results } = JSON.parse(raw);
      const poku = results.find(({ name }) => name.includes('Poku'));
      const other = results.find(({ name }) => !name.includes('Poku'));
      const pokuMean = poku.summary.time_wall_clock.mean;
      const otherMean = other.summary.time_wall_clock.mean;

      if (!pokuCollected) {
        pokuMeanSum += pokuMean;
        if (!pokuSha) {
          const match = poku.name.match(/\((\w+)\)/);
          if (match) pokuSha = match[1];
        }
      }

      otherMeanSum += otherMean;
      ratioSum += otherMean / pokuMean;
      comparisons.push({ scenario, other, poku });
    }

    pokuCollected = true;
    runnerResults.push({
      runner,
      avgMean: otherMeanSum / scenarios.length,
      avgRatio: ratioSum / scenarios.length,
      comparisons,
    });
  }

  return {
    pokuMean: pokuMeanSum / scenarios.length,
    pokuSha,
    runnerResults,
  };
};

const runners = [
  {
    name: 'jest',
    icon: '🃏',
    title: 'Jest',
    repository: 'https://github.com/jestjs/jest',
    expectedRatio: 3,
  },
  {
    name: 'vitest',
    icon: '⚡️',
    title: 'Vitest',
    repository: 'https://github.com/vitest-dev/vitest',
    expectedRatio: 3,
  },
  {
    name: 'deno',
    icon: '🦕',
    title: 'Deno',
    repository: 'https://github.com/denoland/deno',
  },
  {
    name: 'node',
    icon: '🐢',
    title: 'Node.js',
    repository: 'https://github.com/nodejs/node',
  },
  {
    name: 'bun',
    icon: '🍞',
    title: 'Bun',
    repository: 'https://github.com/oven-sh/bun',
  },
];

const runnersWithoutThresholds = runners.map(
  ({ expectedRatio, ...runner }) => runner
);

const categories = [
  {
    label: '🏃🏻‍♀️ Test Runner',
    name: 'execution',
    runners,
  },
  {
    label: '🧬 No Isolation',
    name: 'no-isolation',
    runners: runnersWithoutThresholds,
  },
  {
    label: '🧪 Assertion',
    name: 'assertions',
    runners: runnersWithoutThresholds,
  },
  {
    label: '📸 Snapshot',
    name: 'snapshots',
    runners: runnersWithoutThresholds,
  },
  {
    label: '🔗 Nesting',
    name: 'nesting',
    runners: runnersWithoutThresholds,
  },
].filter(({ name }) => mode === 'all' || mode === name);

const details = [];
const failures = [];
let pokuSha = '';

const rows = [];

for (const cat of categories) {
  const data = await getCategoryData(cat.name, cat.runners);
  if (!pokuSha) pokuSha = data.pokuSha;

  const pokuCell = formatTime(data.pokuMean);
  const runnerCells = data.runnerResults.map(({ avgMean }) =>
    formatTime(avgMean, data.pokuMean)
  );

  failures.push(...getExitFailures(cat, data.runnerResults));

  if (isCI) failures.push(...getRatioFailures(data.runnerResults));

  rows.push(`| **${cat.label}** | ${pokuCell} | ${runnerCells.join(' | ')} |`);
  details.push(await getDetails(cat, data.runnerResults));
}

const header = `| | 🐷 Poku | ${runners.map(formatName).join(' | ')} |`;
const separator = `| :--- | :---: | ${runners.map(() => ':---:').join(' | ')} |`;
const table = [header, separator, ...rows].join('\n');

const output = [
  '## 🎖️ Benchmarks',
  '',
  `- ${pokuSha}`,
  '',
  table,
  '',
  '<details>',
  '<summary>',
  '<strong>ℹ Extensive Details</strong>',
  '</summary>',
  '',
  '### 🖥️ Setup',
  '',
  `- **OS:** ${platform()} ${arch()}  `,
  `- **CPU:** ${cpus()[0].model.trim()} (${cpus().length} cores)  `,
  `- **RAM:** ${(totalmem() / 1024 ** 3).toFixed(2)} GB  `,
  '- **Memory:** the peak of the largest process in each run, not the sum of all its processes',
  '',
  '---',
  '',
  ...details,
  '</details>',
  '',
].join('\n');

await writeFile('./output.md', output);

const commentLength = output.trim().length;

if (commentLength > COMMENT_LIMIT) {
  failures.push(
    `The comment has ${commentLength} characters, ${commentLength - COMMENT_LIMIT} more than the limit of ${COMMENT_LIMIT}.`
  );
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  exit(1);
}
