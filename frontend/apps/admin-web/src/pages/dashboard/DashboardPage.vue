<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue'
import { readSession } from '@hulao/shared'
import { request } from '../../../../../packages/shared/src/workflow/model'
import { RefreshCw } from 'lucide-vue-next'
import { mode, session } from '../../services/data'
import DemoDashboard from './DemoDashboard.vue'
import DailyActivityChart from './DailyActivityChart.vue'
import TaskStatusChart from './TaskStatusChart.vue'
import { chartColors, taskChartColor, type DailyChartPoint } from './dashboard-charts'
import WorkInbox from '../../../../../packages/shared/src/workflow/WorkInbox.vue'
import {
  captureDashboardRequest,
  createRequestGuard,
  dashboardGroupLabel,
  dashboardLabels,
  dashboardLocation,
  dashboardRowKey,
  defaultWindow,
  formatTime,
  loadDashboardDirectory,
  selectedDashboardRows,
  statusLabels,
  statusOptions,
  validateDashboard,
  validateWindow,
  taskArrangementSeries,
  taskStatusSegments,
  type DashboardSnapshot,
  type DashboardSelection,
  type DateWindow,
  type Row,
} from './dashboard'

function resetFilters() {
  elderId.value = ''
  shiftId.value = ''
  status.value = ''
  start.value = dates.start
  end.value = dates.end
  void refresh()
}
const dates = defaultWindow(Date.now(), 1)
const start = ref(dates.start),
  end = ref(dates.end)
function applyWindow(days: number) {
  const window = defaultWindow(Date.now(), days)
  start.value = window.start
  end.value = window.end
  void refresh()
}
function isWindow(days: number) {
  const window = defaultWindow(Date.now(), days)
  return start.value === window.start && end.value === window.end
}
const elderId = ref(''),
  shiftId = ref(''),
  status = ref('')
const elders = ref<Row[]>([]),
  shifts = ref<Row[]>([])
const loading = ref(false),
  catalogError = ref(''),
  error = ref(''),
  rangeError = ref('')
const snapshot = shallowRef<DashboardSnapshot | null>(null)
const selection = ref<DashboardSelection>({ kind: 'pending' })
const drilldown = ref<HTMLElement>()
const page = ref(1),
  pageSize = 20
let disposed = false
function currentScope(): string | null {
  const current = readSession()
  return mode === 'api' &&
    current?.mode === 'api' &&
    !!current.accessToken &&
    ['admin', 'supervisor'].includes(current.role || '')
    ? JSON.stringify([
        current.accountKey,
        current.userId,
        current.role,
        current.accessToken,
      ])
    : null
}
const guard = createRequestGuard(currentScope)
const directoryGuard = createRequestGuard(currentScope)
const owner = ref<string | null>(null)
const visible = computed(
  () => !!session.value && !!owner.value && owner.value === currentScope(),
)
const shown = computed(() => (visible.value ? snapshot.value : null))
const selectedRows = computed(() =>
  shown.value ? selectedDashboardRows(shown.value, selection.value) : [],
)
const displayedRows = computed(() =>
  selectedRows.value.slice((page.value - 1) * pageSize, page.value * pageSize),
)
const pages = computed(() =>
  Math.max(1, Math.ceil(selectedRows.value.length / pageSize)),
)
const selectedTitle = computed(() =>
  selection.value.kind === 'pending'
    ? '待处理事项 · 详情'
    : selection.value.kind === 'card' || selection.value.kind === 'comparison'
      ? dashboardLabels[selection.value.key || ''] || '工作事项'
      : selection.value.kind === 'trend'
        ? `${selection.value.key || ''} · 计划服务`
        : selection.value.kind === 'activity'
          ? `${selection.value.key || ''} · 任务安排`
          : `${dashboardLabels[selection.value.section || ''] || '分类'} · ${dashboardGroupLabel(selection.value.section || '', selection.value.key || '')}`,
)
const taskSummary = computed(() =>
  shown.value ? taskStatusSegments(shown.value) : { total: 0, groups: [] },
)
const taskGroups = computed(() => taskSummary.value.groups.map((group) => ({
  ...group,
  label: statusLabels[group.key] || '状态待核实',
  color: taskChartColor(group.key),
})))
const taskSeries = [
  { key: 'completed', label: '已完成', color: chartColors.completed },
  { key: 'overdue', label: '已逾期', color: chartColors.overdue },
  { key: 'other', label: '其他安排', color: chartColors.other },
]
const arrangements = computed<DailyChartPoint[]>(() =>
  shown.value ? taskArrangementSeries(shown.value).map((point) => ({
    date: point.date,
    value: point.count,
    parts: [point.completed, point.overdue, point.count - point.completed - point.overdue],
    opensDetails: point.count > 0,
  })) : [],
)
const planRates = computed<DailyChartPoint[]>(() =>
  (shown.value?.task_trend ?? []).map((point) => {
    const completion = point.completion as { numerator: number; denominator: number; ratio: number | null }
    return {
      date: String(point.date),
      value: completion.ratio === null ? null : completion.ratio * 100,
      detail: completion.denominator
        ? `已完成 ${completion.numerator} / ${completion.denominator} 项`
        : '当日无到期计划',
      opensDetails: completion.denominator > 0,
    }
  }),
)
function elderNameFallback(row: Row) {
  return typeof row.elder_id === 'string' ? '老人信息' : '未关联老人'
}
const distributionPanels = computed(() => {
  const data = shown.value?.distributions || {}
  return Object.entries(data)
    .filter(([, groups]) => groups.length)
    .map(([key, groups]) => ({
      key,
      label: dashboardLabels[key] || key,
      groups,
    }))
})
function message(reason: unknown) {
  return reason instanceof Error ? reason.message : '加载失败，请重试。'
}
async function loadDirectories() {
  const accepts = directoryGuard.begin()
  catalogError.value = ''
  const [elderResult, shiftResult] = await Promise.allSettled([
    loadDashboardDirectory(request, '/elders', accepts),
    loadDashboardDirectory(request, '/shifts', accepts),
  ])
  if (disposed || !accepts()) return
  if (elderResult.status === 'fulfilled' && elderResult.value)
    elders.value = elderResult.value
  else catalogError.value = '老人目录暂未载入，仍可查看不按老人筛选的看板。'
  if (shiftResult.status === 'fulfilled' && shiftResult.value)
    shifts.value = shiftResult.value
  else catalogError.value = '班次目录暂未载入，仍可查看不按班次筛选的看板。'
}
async function refresh() {
  if (mode !== 'api' || disposed) return
  const window: DateWindow = { start: start.value, end: end.value }
  rangeError.value = validateWindow(window) || ''
  if (rangeError.value) return
  const accepts = guard.begin()
  snapshot.value = null
  error.value = ''
  page.value = 1
  selection.value = { kind: 'pending' }
  owner.value = currentScope()
  if (!owner.value) {
    error.value = '请使用主管或管理员服务器账号登录。'
    loading.value = false
    return
  }
  loading.value = true
  const captured = captureDashboardRequest(window, {
    elder_id: elderId.value,
    shift_id: shiftId.value,
    status: status.value,
  })
  try {
    const response = await request(captured.path)
    if (disposed) return
    if (!accepts()) {
      if (owner.value !== currentScope()) clear()
      return
    }
    snapshot.value = validateDashboard(
      response,
      captured.window,
      captured.filters,
    )
  } catch (failure) {
    if (!disposed && accepts()) error.value = message(failure)
  } finally {
    if (!disposed && accepts()) loading.value = false
  }
}
async function choose(next: DashboardSelection) {
  selection.value = next
  page.value = 1
  await nextTick()
  drilldown.value?.focus({ preventScroll: true })
  drilldown.value?.scrollIntoView({
    block: 'start',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'instant'
      : 'smooth',
  })
}
function barWidth(value: number, values: number[]) {
  const max = Math.max(1, ...values)
  return `${Math.max(value ? 4 : 0, (value / max) * 100)}%`
}
function clear() {
  guard.invalidate()
  directoryGuard.invalidate()
  snapshot.value = null
  owner.value = null
  elders.value = []
  shifts.value = []
  catalogError.value = ''
  loading.value = false
  error.value = ''
}
function checkSession() {
  if (owner.value !== currentScope()) clear()
}
watch(
  session,
  () => {
    clear()
    if (currentScope()) {
      void loadDirectories()
      void refresh()
    }
  },
  { immediate: true, flush: 'sync' },
)
onMounted(() => {
  window.addEventListener('storage', checkSession)
  window.addEventListener('focus', checkSession)
  window.addEventListener('hulao:unauthorized', clear)
})
onBeforeUnmount(() => {
  disposed = true
  clear()
  window.removeEventListener('storage', checkSession)
  window.removeEventListener('focus', checkSession)
  window.removeEventListener('hulao:unauthorized', clear)
})
</script>

<template>
  <DemoDashboard v-if="mode === 'demo'" />
  <main v-else class="dashboard-page">
    <header class="dashboard-header">
      <div>
        <h1>今日工作</h1>
        <p>{{ session?.role === 'supervisor' ? '照护主管：先处理风险和待办，再查看照护进展' : '机构管理：先处理风险和待办，再查看运营分析' }}</p>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="刷新完整看板"
        title="刷新完整看板"
        :disabled="loading"
        @click="refresh"
      >
        <RefreshCw :size="18" aria-hidden="true" />
      </button>
    </header>
    <nav class="daily-shortcuts" aria-label="常用办理">
      <a href="#operations-analysis">数据图表</a><RouterLink to="/elders">查看老人</RouterLink><RouterLink to="/admission">新入住</RouterLink><RouterLink to="/workflows/handovers">交接班</RouterLink><RouterLink to="/family">编写家属简报</RouterLink>
    </nav>
    <WorkInbox compact />
    <section id="operations-analysis" class="operations-analysis" aria-labelledby="operations-analysis-title">
      <div class="section-heading">
        <div>
          <h2 id="operations-analysis-title">照护数据图表</h2>
          <p>按所选日期汇总，点击图表可查看明细。</p>
        </div>
        <div class="range-shortcuts" role="group" aria-label="统计时间范围">
          <button type="button" :aria-pressed="isWindow(1)" :disabled="loading" @click="applyWindow(1)">今天</button>
          <button type="button" :aria-pressed="isWindow(7)" :disabled="loading" @click="applyWindow(7)">近7天</button>
          <button type="button" :aria-pressed="isWindow(30)" :disabled="loading" @click="applyWindow(30)">近30天</button>
        </div>
      </div>
    <form class="filters" @submit.prevent="refresh">
      <label
        >开始日期（含）<CareDateTime v-model="start" type="date" required /></label>
      <label
        >结束日期（不含）<CareDateTime v-model="end" type="date" required /></label>
      <label
        >老人<CareSelect v-model="elderId" aria-label="老人">
          <option value="">全部授权老人</option>
          <option
            v-for="elder in elders"
            :key="String(elder.id)"
            :value="String(elder.id)"
          >
            {{ elder.name
            }}<template v-if="elder.bed_label">
              · {{ elder.bed_label }}</template
            >
          </option>
        </CareSelect></label
      >
      <label
        >班次<CareSelect v-model="shiftId">
          <option value="">所有班次</option>
          <option
            v-for="shift in shifts"
            :key="String(shift.id)"
            :value="String(shift.id)"
          >
            {{ shift.name }}
          </option>
        </CareSelect></label
      >
      <label
        >状态<CareSelect v-model="status">
          <option value="">全部状态</option>
          <option v-for="value in statusOptions" :key="value" :value="value">
            {{ statusLabels[value] || '状态待核实' }}
          </option>
        </CareSelect></label
      >
      <button type="submit" :disabled="loading">应用筛选</button>
      <button
        type="button"
        class="secondary"
        :disabled="loading"
        @click="resetFilters"
      >
        重置筛选
      </button>
      <p class="filter-note">按北京时间统计，更改条件后点击应用筛选。</p>
      <p v-if="rangeError" class="error" role="alert">{{ rangeError }}</p>
      <p v-if="catalogError" class="muted" role="status">{{ catalogError }}</p>
    </form>
    <p v-if="loading" role="status">正在更新看板…</p>
    <div v-if="error" class="error-state" role="alert">
      <p>{{ error }}</p>
      <button type="button" @click="refresh">重试</button>
    </div>
    <template v-if="shown">
      <section class="snapshot-meta">
        <p>
          <strong>更新于</strong> · {{ formatTime(shown.as_of) }}（北京时间）
        </p>
        <p>展示当前待办与照护进展，点击指标可查看明细。</p>
      </section>
      <section class="metric-grid" aria-label="待处理统计">
        <button
          v-for="(card, key) in shown.cards"
          :key="key"
          type="button"
          class="metric"
          :class="{
            selected: selection.kind === 'card' && selection.key === key,
          }"
          @click="choose({ kind: 'card', key })"
        >
          <span>{{ dashboardLabels[key] || key }}</span
          ><strong>{{ card.count }}</strong
          ><small
            >上期 {{ card.previous_count }} · {{ card.change > 0 ? '+' : ''
            }}{{ card.change }} ·
            {{
              card.change_ratio === null
                ? '暂无可计算数据'
                : new Intl.NumberFormat('zh-CN', {
                    style: 'percent',
                    maximumFractionDigits: 1,
                  }).format(card.change_ratio)
            }}</small
          >
        </button>
      </section>
      <div class="overview-charts care-chart-board">
        <TaskStatusChart
          description="所选范围内的任务分布，点击状态查看明细。"
          :total="taskSummary.total"
          :groups="taskGroups"
          :selected="selection.kind === 'distribution' && selection.section === 'tasks' ? selection.key : undefined"
          empty-message="当前范围暂无任务，可调整日期或筛选条件。"
          @select="choose({ kind: 'distribution', section: 'tasks', key: $event })"
        />
        <DailyActivityChart
          title="每日任务安排"
          description="按服务或截止日期汇总人工与计划任务，点击有任务的日期查看明细。"
          kind="bars"
          :points="arrangements"
          :series="taskSeries"
          :selected="selection.kind === 'activity' ? selection.key : undefined"
          unit="项任务"
          empty-message="所选日期暂无任务安排。"
          @select="choose({ kind: 'activity', key: $event })"
        />
      </div>
      <DailyActivityChart
        title="计划服务完成率"
        description="按日统计已到服务时间的计划任务，点击有数据的日期查看明细。"
        kind="rate"
        :points="planRates"
        :selected="selection.kind === 'trend' ? selection.key : undefined"
        unit="%"
        empty-message="所选日期暂无到期计划，完成率暂不可计算。"
        @select="choose({ kind: 'trend', key: $event })"
      />
      <details class="chart-section">
        <summary>查看上一周期对比</summary>
        <div class="filters">
          <button
            v-for="(card, key) in shown.comparison.cards"
            :key="key"
            type="button"
            class="secondary"
            @click="choose({ kind: 'comparison', key })"
          >
            {{ dashboardLabels[key] }} · {{ card.count }}项
          </button>
        </div>
      </details>
      <section
        v-for="panel in distributionPanels"
        :key="panel.key"
        class="chart-section"
      >
        <h2>{{ panel.label }}</h2>
        <div class="distribution-list">
          <button
            v-for="group in panel.groups"
            :key="group.key"
            type="button"
            class="distribution"
            :class="{
              selected:
                selection.kind === 'distribution' &&
                selection.section === panel.key &&
                selection.key === group.key,
            }"
            :aria-pressed="
              selection.kind === 'distribution' &&
              selection.section === panel.key &&
              selection.key === group.key
            "
            @click="
              choose({
                kind: 'distribution',
                section: panel.key,
                key: group.key,
              })
            "
          >
            <span>{{ dashboardGroupLabel(panel.key, group.key) }}</span
            ><strong>{{ group.count }}</strong
            ><span class="distribution-track"
              ><span
                :style="{
                  width: barWidth(
                    group.count,
                    panel.groups.map((item) => item.count),
                  ),
                }" /></span
            ><small>查看 {{ group.ids.length }} 项</small>
          </button>
        </div>
      </section>
      <section class="pending-section">
        <div class="section-heading">
          <div>
            <h2>优先待处理</h2>
            <p>优先关注待分级事件、人工标记的高风险事项和临近期限的任务。</p>
          </div>
          <button
            type="button"
            class="secondary"
            @click="choose({ kind: 'pending' })"
          >
            查看全部 {{ shown.pending_work.items.length }} 项
          </button>
        </div>
        <ul>
          <li
            v-for="item in shown.pending_work.items.slice(0, 5)"
            :key="String(item.kind) + ':' + String(item.id)"
          >
            <div>
              <strong
                >{{ item.elder_name || '老人信息暂不可用' }} ·
                {{ item.title }}</strong
              >
              <p>
                {{ statusLabels[String(item.status)] || '状态待核实' }} ·
                {{ item.priority_reason || '按业务状态办理'
                }}<span v-if="item.assigned_name">
                  · {{ item.assigned_name }}</span
                >
              </p>
            </div>
            <RouterLink :to="dashboardLocation(item)">进入办理</RouterLink>
          </li>
        </ul>
        <p v-if="!shown.pending_work.items.length" role="status">
          当前筛选下暂无待处理事项。
        </p>
      </section>
      <section
        ref="drilldown"
        class="drilldown"
        tabindex="-1"
        aria-label="指标明细"
        aria-live="polite"
      >
        <div class="section-heading">
          <div>
            <h2>{{ selectedTitle }}</h2>
            <p>进入对应事项，查看来源并跟进处理。</p>
          </div>
          <span>{{ selectedRows.length }} 项</span>
        </div>
        <ul>
          <li v-for="row in displayedRows" :key="dashboardRowKey(row)">
            <div>
              <strong
                >{{ row.elder_name || elderNameFallback(row) }} ·
                {{
                  row.title || dashboardLabels[String(row.kind)] || '业务事项'
                }}</strong
              >
              <p>
                {{ statusLabels[String(row.status)] || '状态待核实' }} ·
                {{ formatTime(row.metric_at || row.created_at)
                }}<span v-if="row.assigned_name">
                  · 负责人：{{ row.assigned_name }}</span
                >
              </p>
              <details>
                <summary>查看编号与来源</summary>
                <p>
                  {{ row.id
                  }}<span v-if="row.source_id"> · 来源 {{ row.source_id }}</span
                  ><span v-if="row.due_at">
                    · 截止 {{ formatTime(row.due_at) }}</span
                  >
                </p>
              </details>
            </div>
            <RouterLink :to="dashboardLocation(row)">查看对象</RouterLink>
          </li>
        </ul>
        <p v-if="!displayedRows.length" class="muted">当前指标暂无相关明细。</p>
        <nav v-if="selectedRows.length > pageSize" class="pagination">
          <button
            type="button"
            class="secondary"
            :disabled="page <= 1"
            @click="page--"
          >
            上一页</button
          ><span>第 {{ page }} / {{ pages }} 页</span
          ><button
            type="button"
            class="secondary"
            :disabled="page >= pages"
            @click="page++"
          >
            下一页
          </button>
        </nav>
      </section>
      <details class="definitions">
        <summary>统计口径与排除项</summary>
        <dl>
          <template v-for="(value, key) in shown.definitions" :key="key"
            ><dt>{{ dashboardLabels[String(key)] || key }}</dt>
            <dd>
              {{ String(value).replaceAll('null', '暂无可计算数据') }}
            </dd></template
          >
        </dl>
        <p v-for="(value, key) in shown.excluded" :key="key">
          {{
            key === 'future_trend_task_rows'
              ? '排除的未来任务行'
              : '无效任务时间行'
          }}：{{ value }}
        </p>
        <p>
          同比或环比不能替代服务质量判断；上一周期比较采用当前处理状态，不还原历史时点。
        </p>
      </details>
    </template>
    </section>
  </main>
</template>

<style scoped>
.daily-shortcuts { display:flex; flex-wrap:wrap; gap:10px; margin:18px 0 24px; }
.daily-shortcuts a { display:flex; align-items:center; min-height:44px; padding:10px 18px; border:1px solid #d0dfd3; border-radius:12px; background:#f5f8f1; color:#315b42; text-decoration:none; }
.operations-analysis { margin-top:28px; border-top:1px solid var(--hl-border); padding-top:20px; scroll-margin-top:90px; }
.operations-analysis > .section-heading { flex-wrap:wrap; margin-bottom:20px; }
.operations-analysis > .section-heading h2 { margin:0; }
.operations-analysis > .section-heading p { margin:8px 0 0; color:var(--hl-muted); }
.range-shortcuts { display:flex; flex-wrap:wrap; gap:8px; }
.range-shortcuts button { min-height:44px; padding:8px 14px; border:1px solid var(--hl-border); border-radius:10px; background:#fff; color:var(--hl-ink); }
.range-shortcuts button[aria-pressed="true"] { border-color:var(--hl-primary); background:var(--hl-primary); color:#fff; }

.dashboard-page {
  min-width: 0;
  max-width: 1440px;
  margin: 0 auto;
  padding: 20px;
  color: var(--hl-ink, #20282e);
  overflow-wrap: anywhere;
}
.dashboard-header,
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.dashboard-header {
  position: static;
}
h1 {
  margin: 0;
  font-size: 24px;
}
h2 {
  margin: 0 0 8px;
  font-size: 18px;
}
p {
  color: var(--hl-muted, #5f6b73);
  line-height: 1.55;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 12px;
  padding-block: 14px;
  border-block: 1px solid var(--hl-border, #dce3e7);
}
.filters label {
  display: grid;
  gap: 6px;
  min-width: 150px;
}
input,
select {
  min-height: 42px;
  max-width: 100%;
  padding: 8px;
  color: var(--hl-ink, #20282e);
  background: #fff;
  border: 1px solid var(--hl-border, #dce3e7);
  border-radius: 6px;
}
button {
  min-height: 40px;
  padding: 8px 12px;
  color: white;
  background: var(--hl-primary, #1767cf);
  border: 1px solid var(--hl-primary, #1767cf);
  border-radius: 6px;
}
.icon-button {
  display: inline-grid;
  place-items: center;
  width: 44px;
  padding: 0;
}
.secondary {
  color: var(--hl-ink, #20282e);
  background: white;
  border-color: var(--hl-border, #dce3e7);
}
.filter-note {
  flex-basis: 100%;
  margin: 0;
  font-size: 14px;
}
.snapshot-meta {
  padding: 10px 0;
}
.metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.metric {
  display: grid;
  min-height: 112px;
  gap: 5px;
  justify-items: start;
  color: var(--hl-ink, #20282e);
  text-align: left;
  background: #fff;
  border-color: var(--hl-border, #dce3e7);
}
.metric {
  border-radius: 14px;
  padding: 18px;
  background: var(--hl-glass-bg);
  box-shadow: 0 5px 20px rgb(52 42 87 / 4%);
}
.metric strong {
  font-size: 26px;
}
.metric small {
  color: var(--hl-muted, #5f6b73);
}
.selected {
  outline: 2px solid var(--hl-primary, #1767cf);
  outline-offset: 1px;
}
.chart-section,
.pending-section,
.drilldown,
.definitions {
  padding-block: 16px;
  border-bottom: 1px solid var(--hl-border, #dce3e7);
}
.chart-section,
.pending-section,
.drilldown {
  margin-top: 18px;
  padding: 20px;
  border: 1px solid var(--hl-border);
  border-radius: 16px;
  background: var(--hl-glass-bg);
}
.distribution-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.distribution {
  display: grid;
  grid-template-columns: minmax(100px, 1fr) auto;
  align-items: center;
  gap: 5px 10px;
  width: min(100%, 280px);
  min-height: 78px;
  color: var(--hl-ink, #20282e);
  text-align: left;
  background: #fff;
  border-color: var(--hl-border, #dce3e7);
}
.distribution-track {
  grid-column: 1 / -1;
  height: 8px;
  background: #edf1f3;
  border-radius: 4px;
  overflow: hidden;
}
.distribution-track > span {
  display: block;
  height: 100%;
  background: var(--hl-primary);
}
.distribution small {
  grid-column: 1 / -1;
  color: var(--hl-muted, #5f6b73);
}
.chart-section > summary {
  cursor: pointer;
  font-weight: 600;
}
.drilldown {
  scroll-margin-top: 90px;
}
.drilldown:focus {
  outline: 2px solid var(--hl-primary);
  outline-offset: 3px;
}
ul {
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-block: 12px;
  border-bottom: 1px solid var(--hl-border, #dce3e7);
}
li > div {
  min-width: 0;
}
li p {
  margin: 5px 0;
  font-size: 14px;
}
li a {
  display: inline-flex;
  align-items: center;
  min-height: 42px;
  color: var(--hl-primary, #1767cf);
  white-space: nowrap;
}
details summary {
  min-height: 40px;
  cursor: pointer;
}
details p {
  overflow-wrap: anywhere;
}
dl {
  display: grid;
  grid-template-columns: minmax(120px, 220px) minmax(0, 1fr);
  gap: 8px 16px;
}
dd {
  margin: 0;
}
.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding-top: 12px;
}
.error,
.error-state {
  color: var(--hl-danger, #b52d38);
}
.muted {
  color: var(--hl-muted, #5f6b73);
}
@media (max-width: 600px) {
  .dashboard-page {
    padding: 12px;
  }
  .filters label {
    flex: 1 1 140px;
  }
  li {
    flex-direction: column;
    gap: 4px;
  }
  li a {
    white-space: normal;
  }
}
@media (max-width: 900px) {
  .metric-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 360px) {
  .metric-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
