<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import {
  ChartColumn,
  ChartNoAxesCombined,
  ClipboardList,
  MoveHorizontal,
} from 'lucide-vue-next'
import DashboardChartCard from './DashboardChartCard.vue'
import {
  chartDay,
  chartNumber,
  chartScale,
  type ChartSeries,
  type DailyChartPoint,
} from './dashboard-charts'

const props = defineProps<{
  title: string
  description: string
  kind: 'bars' | 'rate' | 'line'
  points: DailyChartPoint[]
  series?: readonly ChartSeries[]
  unit: string
  emptyMessage: string
  selected?: string
  summary?: string
}>()
const emit = defineEmits<{ select: [date: string] }>()
const gradientId = useId()
const viewport = ref<HTMLElement>()
const plot = ref<HTMLElement>()
const hovered = ref('')
const inspected = ref('')
const scrollable = ref(false)
let resizeObserver: ResizeObserver | undefined
const labels = computed(() => props.series ?? [])
const lastPoint = computed(() => {
  const known = props.points.filter((point) => point.value !== null)
  const preferred =
    props.kind === 'bars'
      ? known.filter((point) => (point.value ?? 0) > 0).at(-1)
      : known.at(-1)
  return preferred ?? known.at(-1) ?? props.points.at(-1)
})
const tabDate = computed(
  () => inspected.value || props.selected || lastPoint.value?.date,
)
const active = computed(() =>
  props.points.find((point) => point.date === (hovered.value || tabDate.value)),
)
const ticks = computed(() => {
  if (props.kind === 'rate') return [0, 25, 50, 75, 100]
  const peak = Math.max(0, ...props.points.map((point) => point.value ?? 0))
  return chartScale(props.kind === 'line' && peak <= 3 ? peak + 1 : peak)
})
const maximum = computed(() => ticks.value.at(-1)!)
const axisUnit = computed(() =>
  props.kind === 'rate' ? '%' : props.unit.slice(0, 1),
)
const hasData = computed(() =>
  props.points.some(
    (point) =>
      point.value !== null && (props.kind === 'rate' || point.value > 0),
  ),
)
const labelStep = computed(() =>
  props.points.length > 7 ? (props.points.length > 31 ? 7 : 4) : 1,
)
const traces = computed(() => {
  if (props.kind === 'bars') return []
  const segments: Array<{ x: number; y: number }[]> = []
  let segment: { x: number; y: number }[] = []
  props.points.forEach((point, index) => {
    if (point.value === null) {
      if (segment.length) segments.push(segment)
      segment = []
    } else {
      segment.push({ x: index * 50 + 25, y: 100 - percent(point.value) })
    }
  })
  if (segment.length) segments.push(segment)
  return segments
    .filter((part) => part.length > 1)
    .map((part) => {
      const coordinates = part.map(({ x, y }) => `${x},${y}`).join(' ')
      return {
        coordinates,
        area: `${part[0].x},100 ${coordinates} ${part[part.length - 1].x},100`,
      }
    })
})

function percent(value: number) {
  return (value / maximum.value) * 100
}
function displayValue(value: number | null) {
  return value !== null && props.kind === 'rate'
    ? `${chartNumber(value)}%`
    : chartNumber(value)
}
function pointLabel(point: DailyChartPoint) {
  const breakdown = labels.value
    .map(
      (series, index) =>
        `${series.label}${chartNumber(point.parts?.[index] ?? null)}`,
    )
    .join('，')
  const amount =
    point.value === null
      ? ''
      : displayValue(point.value) + (props.kind === 'rate' ? '' : props.unit)
  const context =
    point.detail || (point.value === null ? '数据待核实' : breakdown)
  return [point.date, amount, context, point.opensDetails && '查看任务明细']
    .filter(Boolean)
    .join('，')
}
function inspectDate(date: string) {
  inspected.value = date
  hovered.value = ''
}
function pick(point: DailyChartPoint) {
  inspectDate(point.date)
  if (point.opensDetails) emit('select', point.date)
}
function navigate(event: KeyboardEvent, index: number) {
  const positions: Record<string, number> = {
    ArrowLeft: index - 1,
    ArrowRight: index + 1,
    Home: 0,
    End: props.points.length - 1,
  }
  const target = positions[event.key]
  if (target === undefined) return
  event.preventDefault()
  const next = Math.max(0, Math.min(target, props.points.length - 1))
  plot.value?.querySelectorAll('button')[next]?.focus()
}
function revealDefault() {
  const window = viewport.value
  const index = props.points.findIndex((point) => point.date === tabDate.value)
  const point = plot.value?.querySelectorAll('button')[index]
  if (!window || !point) return
  const left = point.offsetLeft
  if (
    left < window.scrollLeft ||
    left + point.offsetWidth > window.scrollLeft + window.clientWidth
  ) {
    window.scrollLeft = left - (window.clientWidth - point.offsetWidth) / 2
  }
}
function measureOverflow() {
  const window = viewport.value
  scrollable.value = !!window && window.scrollWidth > window.clientWidth + 1
}
onMounted(() => {
  if (viewport.value && plot.value) {
    resizeObserver = new ResizeObserver(measureOverflow)
    resizeObserver.observe(viewport.value)
    resizeObserver.observe(plot.value)
  }
  measureOverflow()
  revealDefault()
})
onBeforeUnmount(() => resizeObserver?.disconnect())
watch(
  [() => props.points, () => props.selected],
  () => {
    hovered.value = ''
    inspected.value = ''
    measureOverflow()
    revealDefault()
  },
  { flush: 'post' },
)
</script>

<template>
  <DashboardChartCard
    :title="title"
    :description="description"
    :class="`daily-chart daily-chart--${kind}`"
  >
    <template #icon>
      <ChartColumn
        v-if="kind === 'bars'"
        :size="19"
      />
      <ChartNoAxesCombined
        v-else-if="kind === 'rate'"
        :size="19"
      />
      <ClipboardList
        v-else
        :size="19"
      />
    </template>

    <div
      v-if="points.length"
      class="daily-content"
    >
      <div class="daily-readout">
        <div class="readout-value">
          <time :datetime="active?.date">{{ active?.date }}</time>
          <div class="readout-number">
            <strong>{{ displayValue(active?.value ?? null) }}</strong>
            <span v-if="kind !== 'rate'">{{ unit }}</span>
          </div>
          <span
            v-if="active?.detail"
            class="readout-detail"
          >{{
            active.detail
          }}</span>
        </div>
        <span
          v-if="summary"
          class="readout-summary"
        >{{ summary }}</span>
      </div>

      <div
        class="daily-scale"
        :style="{
          '--daily-columns': points.length,
          '--daily-min-width':
            points.length > 7 ? points.length * 27 + 'px' : '0px',
          '--daily-axis-width': Math.max(3, chartNumber(maximum).length) + 'ch',
        }"
      >
        <div
          class="daily-axis"
          aria-hidden="true"
        >
          <span class="axis-unit">{{ axisUnit }}</span>
          <span
            v-for="tick in ticks"
            :key="tick"
            :style="{ bottom: percent(tick) + '%' }"
          >
            {{ chartNumber(tick) }}
          </span>
        </div>
        <div
          ref="viewport"
          class="plot-viewport"
        >
          <div class="plot-content">
            <div
              ref="plot"
              class="plot-grid"
              @pointerleave="hovered = ''"
            >
              <div
                class="plot-guides"
                aria-hidden="true"
              >
                <i
                  v-for="tick in ticks"
                  :key="tick"
                  :style="{ bottom: percent(tick) + '%' }"
                />
              </div>
              <svg
                v-if="traces.length"
                class="plot-traces"
                :viewBox="`0 0 ${points.length * 50} 100`"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    :id="gradientId"
                    x1="0"
                    x2="0"
                    y1="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stop-color="currentColor"
                      stop-opacity=".24"
                    />
                    <stop
                      offset="100%"
                      stop-color="currentColor"
                      stop-opacity=".025"
                    />
                  </linearGradient>
                </defs>
                <g
                  v-for="trace in traces"
                  :key="trace.coordinates"
                >
                  <polygon
                    :points="trace.area"
                    :fill="`url(#${gradientId})`"
                  />
                  <polyline
                    :points="trace.coordinates"
                    vector-effect="non-scaling-stroke"
                  />
                </g>
              </svg>
              <button
                v-for="(point, index) in points"
                :key="point.date"
                type="button"
                class="plot-point"
                :class="{
                  'activity-point': kind === 'bars',
                  'trend-point': kind === 'rate',
                  'plot-point-active': active?.date === point.date,
                }"
                :tabindex="tabDate === point.date ? 0 : -1"
                :aria-label="pointLabel(point)"
                :aria-pressed="
                  point.date === (selected || inspected || lastPoint?.date)
                "
                @pointermove="
                  hovered = $event.pointerType === 'mouse' ? point.date : ''
                "
                @focus="inspectDate(point.date)"
                @keydown="navigate($event, index)"
                @click="pick(point)"
              >
                <span
                  v-if="kind === 'bars' && point.value"
                  class="plot-bar"
                  :style="{ height: percent(point.value) + '%' }"
                  aria-hidden="true"
                >
                  <span
                    v-for="(segment, part) in labels"
                    :key="segment.key"
                    :style="{
                      background: segment.color,
                      flexGrow: point.parts?.[part] ?? 0,
                    }"
                  />
                </span>
                <span
                  v-else-if="kind !== 'bars' && point.value !== null"
                  class="plot-dot"
                  :style="{ bottom: percent(point.value) + '%' }"
                  aria-hidden="true"
                />
                <span
                  v-else-if="point.value === null"
                  class="plot-missing"
                  aria-hidden="true"
                >–</span>
                <span
                  v-else
                  class="plot-zero"
                  aria-hidden="true"
                />
              </button>
            </div>
            <div
              class="plot-dates"
              :class="{ 'plot-week': points.length === 7 }"
              aria-hidden="true"
            >
              <time
                v-for="(point, index) in points"
                :key="point.date"
                :datetime="point.date"
                :class="{ 'axis-date-active': active?.date === point.date }"
              >
                {{
                  index === points.length - 1 ||
                    (index % labelStep === 0 && index < points.length - labelStep)
                    ? chartDay(point.date)
                    : ''
                }}
              </time>
            </div>
          </div>
        </div>
      </div>

      <ul
        v-if="labels.length"
        class="daily-legend"
        :aria-label="active ? active.date + ' 状态明细' : '状态图例'"
      >
        <li
          v-for="(segment, index) in labels"
          :key="segment.key"
        >
          <i
            :style="{ background: segment.color }"
            aria-hidden="true"
          />{{
            segment.label
          }}
          <strong>{{ chartNumber(active?.parts?.[index] ?? null) }}</strong>
        </li>
      </ul>
      <p
        v-if="scrollable"
        class="plot-scroll-hint"
      >
        <MoveHorizontal
          :size="14"
          aria-hidden="true"
        />横向滑动查看日期
      </p>
    </div>
    <p
      v-if="!hasData"
      class="daily-empty"
    >
      {{ emptyMessage }}
    </p>
  </DashboardChartCard>
</template>

<style scoped>
.daily-chart {
  --plot-height: clamp(126px, 16vw, 171px);
}
.daily-chart--rate {
  --chart-accent: #3b7584;
}
.daily-readout {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 20px;
  min-height: 68px;
  margin-bottom: 3px;
}
.readout-value {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  column-gap: 9px;
}
.readout-value time {
  flex-basis: 100%;
  margin-bottom: 2px;
  font-size: 12px;
  font-weight: 650;
  color: var(--chart-muted);
}
.readout-number {
  display: flex;
  align-items: baseline;
  gap: 5px;
  white-space: nowrap;
}
.readout-number strong {
  color: var(--chart-accent);
  font-size: clamp(30px, 4vw, 43px);
  line-height: 1.08;
  font-weight: 750;
  letter-spacing: -0.05em;
}
.readout-number span,
.readout-detail,
.readout-summary {
  color: var(--chart-muted);
  font-size: 12px;
}
.readout-summary {
  padding: 5px 10px;
  color: var(--chart-ink);
  background: #e9f3ea;
  border-radius: 999px;
  font-weight: 650;
}
.daily-scale {
  display: grid;
  grid-template-columns: max(27px, var(--daily-axis-width)) minmax(0, 1fr);
  gap: 8px;
  min-width: 0;
}
.daily-axis {
  position: relative;
  display: grid;
  justify-items: end;
  height: var(--plot-height);
  margin-top: 22px;
  color: var(--chart-muted);
  font-size: 11px;
}
.daily-axis span {
  position: absolute;
  right: 0;
  white-space: nowrap;
  transform: translateY(50%);
}
.daily-axis .axis-unit {
  top: -24px;
  bottom: auto;
  transform: none;
}
.plot-viewport {
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: thin;
  scrollbar-color: #a6bcac transparent;
  overscroll-behavior-x: contain;
}
.plot-content {
  min-width: var(--daily-min-width);
  padding-top: 22px;
}
.plot-grid,
.plot-dates {
  display: grid;
  grid-template-columns: repeat(var(--daily-columns), minmax(0, 1fr));
}
.plot-grid {
  position: relative;
  isolation: isolate;
  height: var(--plot-height);
}
.plot-guides,
.plot-traces {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.plot-guides i {
  position: absolute;
  inset-inline: 0;
  border-top: 1px dashed #dbe7df;
}
.plot-guides i:first-child {
  border-top: 1px solid #b9ccbf;
}
.plot-traces {
  width: 100%;
  height: 100%;
  overflow: visible;
  color: var(--chart-accent);
}
.plot-traces polyline {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.25px;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.plot-point {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  min-width: 0;
  height: 100%;
  padding: 0;
  color: var(--chart-muted);
  border: 0;
  border-radius: 8px 8px 0 0;
  background: transparent;
}
.plot-point:hover,
.plot-point-active {
  color: var(--chart-ink);
  background: rgb(39 108 78 / 8%);
}
.plot-point:focus-visible {
  z-index: 2;
  outline: 2px solid var(--chart-accent);
  outline-offset: -2px;
}
.plot-bar {
  display: flex;
  flex-direction: column-reverse;
  width: clamp(10px, 65%, 52px);
  overflow: hidden;
  border-radius: 6px 6px 1px 1px;
}
.plot-bar > span {
  flex-basis: 0;
}
.plot-dot {
  position: absolute;
  left: 50%;
  width: 8px;
  height: 8px;
  background: #fffefa;
  border: 2px solid var(--chart-accent);
  border-radius: 50%;
  transform: translate(-50%, 50%);
}
.plot-point-active .plot-dot {
  width: 12px;
  height: 12px;
  background: var(--chart-accent);
  border-color: #fffefa;
  box-shadow: 0 0 0 2px var(--chart-accent);
}
.plot-zero {
  width: min(9px, 50%);
  height: 2px;
  background: #b9ccbf;
  border-radius: 99px;
}
.plot-missing {
  padding-bottom: 3px;
  color: #617b6d;
  line-height: 1;
}
.plot-dates {
  min-height: 25px;
  color: var(--chart-muted);
  font-size: 11px;
  text-align: center;
}
.plot-dates time {
  padding-top: 6px;
  white-space: nowrap;
}
.plot-dates .axis-date-active {
  color: var(--chart-accent);
  font-weight: 750;
}
.daily-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 11px 0 0;
  padding: 0;
  list-style: none;
}
.daily-legend li {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 7px;
  color: var(--chart-muted);
  border: 1px solid var(--chart-border);
  border-radius: 6px;
  background: #fcfdf9;
  font-size: 11px;
  line-height: 1.5;
}
.daily-legend i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.daily-legend strong {
  color: var(--chart-ink);
}
.plot-scroll-hint,
.daily-empty {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0 0;
  color: var(--chart-muted);
  font-size: 12px;
}
@media (max-width: 380px) {
  .plot-week time:nth-child(even) {
    visibility: hidden;
  }
}
</style>
