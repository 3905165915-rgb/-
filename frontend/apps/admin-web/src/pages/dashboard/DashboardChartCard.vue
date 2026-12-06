<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ title: string; description: string }>()
const heading = useId()
</script>

<template>
  <section
    class="care-chart-card"
    :aria-labelledby="heading"
  >
    <header class="chart-heading">
      <span
        class="chart-icon"
        aria-hidden="true"
      ><slot name="icon" /></span>
      <div>
        <h2 :id="heading">
          {{ title }}
        </h2>
        <p>{{ description }}</p>
      </div>
    </header>
    <slot />
  </section>
</template>

<style>
.care-chart-board {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.48fr);
  gap: 16px;
  margin-block: 18px;
}
.care-chart-board > .care-chart-wide {
  grid-column: 1 / -1;
}
@media (max-width: 1060px) {
  .care-chart-board {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
}
</style>

<style scoped>
.care-chart-card {
  --chart-ink: #183a30;
  --chart-muted: #53675e;
  --chart-border: #dce8df;
  --chart-track: #e9f0e9;
  --chart-accent: #1b7059;
  min-width: 0;
  padding: clamp(16px, 2.2vw, 25px);
  color: var(--chart-ink);
  border: 1px solid var(--chart-border);
  border-radius: 22px;
  background:
    radial-gradient(ellipse at 100% 0%, #eff7ee 0%, transparent 56%), #fffefa;
  box-shadow:
    0 2px 5px rgb(28 73 56 / 3%),
    0 10px 24px rgb(36 70 54 / 6%);
  font-variant-numeric: tabular-nums;
}
.chart-heading {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}
.chart-heading h2 {
  margin: 1px 0 4px;
  color: var(--chart-ink);
  font-size: clamp(17px, 2vw, 20px);
  font-weight: 750;
  line-height: 1.3;
}
.chart-heading p {
  margin: 0;
  color: var(--chart-muted);
  font-size: 12px;
  line-height: 1.55;
}
.chart-icon {
  display: grid;
  width: 39px;
  height: 39px;
  flex: 0 0 auto;
  place-items: center;
  color: var(--chart-accent);
  border: 1px solid #d9eadf;
  border-radius: 12px;
  background: #eaf3ea;
}
@media (max-width: 420px) {
  .chart-icon {
    width: 34px;
    height: 34px;
  }
}
</style>
