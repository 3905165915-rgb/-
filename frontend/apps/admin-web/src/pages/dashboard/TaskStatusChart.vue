<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChartPie } from 'lucide-vue-next'
import DashboardChartCard from './DashboardChartCard.vue'
import { chartNumber, type ChartSeries } from './dashboard-charts'

interface Group extends ChartSeries {
  count: number | null
  fraction: number
  offset: number
}

const props = defineProps<{
  description: string
  total: number | null
  groups: Group[]
  selected?: string
  emptyMessage: string
}>()
const emit = defineEmits<{ select: [key: string] }>()
const hoveredKey = ref('')
const activeKey = computed(() => hoveredKey.value || props.selected)
const activeGroup = computed(() =>
  props.groups.find((group) => group.key === activeKey.value),
)
const arcs = computed(() => {
  if (!props.total) return []
  return props.groups
    .filter((group) => group.fraction > 0)
    .map((group) => {
      const span = group.fraction * 100
      const gap = span === 100 ? 0 : Math.min(1.65, span * 0.2)
      return {
        ...group,
        length: span - gap,
        start: group.offset * 100 + gap / 2,
      }
    })
})
</script>

<template>
  <DashboardChartCard
    class="task-status-card"
    title="任务状态总览"
    :description="description"
  >
    <template #icon>
      <ChartPie :size="19" />
    </template>
    <div class="status-content">
      <div class="status-ring">
        <svg
          viewBox="0 0 190 190"
          role="img"
          :aria-label="
            total === null
              ? '任务状态分布，完整数量待核实'
              : `任务状态分布，共${total}项`
          "
        >
          <circle
            cx="95"
            cy="95"
            r="90"
            class="ring-outline"
          />
          <circle
            cx="95"
            cy="95"
            r="74"
            class="ring-track"
          />
          <circle
            v-for="arc in arcs"
            :key="arc.key"
            cx="95"
            cy="95"
            r="74"
            class="ring-segment"
            :class="{ dimmed: activeGroup?.count && activeKey !== arc.key }"
            :stroke="arc.color"
            pathLength="100"
            :stroke-dasharray="`${arc.length} ${100 - arc.length}`"
            :stroke-dashoffset="-arc.start"
            transform="rotate(-90 95 95)"
          />
        </svg>
        <div
          class="ring-value"
          aria-hidden="true"
        >
          <strong :style="{ color: activeGroup?.color }">
            {{ chartNumber(activeGroup ? activeGroup.count : total) }}
          </strong>
          <span>{{ activeGroup?.label ?? '项任务' }}</span>
        </div>
      </div>
      <div
        v-if="groups.length"
        class="status-list"
        @pointerleave="hoveredKey = ''"
      >
        <button
          v-for="group in groups"
          :key="group.key"
          type="button"
          class="status-key"
          :aria-pressed="selected === group.key"
          :aria-label="`${group.label} ${group.count ?? '数量待核实'}，查看任务明细`"
          @pointermove="hoveredKey = $event.pointerType === 'mouse' ? group.key : ''"
          @click="emit('select', group.key)"
        >
          <span class="status-key-name">
            <i
              :style="{ background: group.color }"
              aria-hidden="true"
            />{{
              group.label
            }}
          </span>
          <span class="status-key-count">
            <strong>{{ chartNumber(group.count) }}</strong>
            <small v-if="total && group.count !== null">{{ chartNumber(group.fraction * 100) }}%</small>
          </span>
          <span
            v-if="total"
            class="status-key-track"
            aria-hidden="true"
          >
            <span
              :style="{
                background: group.color,
                width: group.fraction * 100 + '%',
              }"
            />
          </span>
        </button>
      </div>
      <p
        v-if="!total"
        class="status-empty"
      >
        {{ emptyMessage }}
      </p>
    </div>
  </DashboardChartCard>
</template>

<style scoped>
.task-status-card,
.status-content {
  display: flex;
  flex-direction: column;
}
.status-content {
  flex: 1;
  justify-content: space-evenly;
  gap: 13px;
}
.status-ring {
  position: relative;
  display: grid;
  width: min(190px, 72%);
  aspect-ratio: 1;
  margin: 4px auto;
  place-items: center;
}
.status-ring svg {
  width: 100%;
  height: 100%;
  fill: none;
}
.ring-outline {
  stroke: #dce9dd;
}
.ring-track {
  stroke: var(--chart-track);
}
.ring-track,
.ring-segment {
  stroke-width: 20;
}
.ring-segment {
  transition: opacity 150ms ease;
}
.ring-segment.dimmed {
  opacity: 0.38;
}
.ring-value {
  position: absolute;
  display: grid;
  justify-items: center;
  max-width: 61%;
  text-align: center;
  pointer-events: none;
}
.ring-value strong {
  color: var(--chart-ink);
  font-size: clamp(27px, 4vw, 40px);
  font-weight: 750;
  line-height: 1.12;
  letter-spacing: -0.055em;
}
.ring-value span {
  margin-top: 4px;
  color: var(--chart-muted);
  font-size: 12px;
}
.status-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 92px), 1fr));
  gap: 6px;
}
.status-key {
  display: grid;
  gap: 2px;
  min-width: 0;
  padding: 6px 8px;
  text-align: left;
  color: var(--chart-ink);
  border: 1px solid var(--chart-border);
  border-radius: 10px;
  background: #fbfdf8;
}
.status-key:hover,
.status-key[aria-pressed='true'] {
  color: var(--chart-ink);
  border-color: #a4c6b4;
  background: #eaf5ed;
}
.status-key-name,
.status-key-count {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}
.status-key-name {
  font-size: 12px;
  line-height: 1.25;
}
.status-key-name i {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  border-radius: 50%;
}
.status-key-count strong {
  font-size: 16px;
}
.status-key-count small,
.status-empty {
  color: var(--chart-muted);
  font-size: 12px;
}
.status-key-track {
  display: block;
  height: 3px;
  margin-block: 2px;
  overflow: hidden;
  background: var(--chart-track);
  border-radius: 5px;
}
.status-key-track > span {
  display: block;
  height: 100%;
  border-radius: inherit;
}
.status-empty {
  margin: 7px 0 0;
  text-align: center;
}
@media (max-width: 600px) {
  .status-ring {
    width: min(172px, 73%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ring-segment {
    transition: none;
  }
}
</style>
