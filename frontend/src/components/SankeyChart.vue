<script setup>
import { computed } from 'vue'
import { H, NODE_W, W, computeSankey } from '../sankeyLayout'

// A Sankey diagram drawn as plain SVG. Columns of nodes from left to right, links as ribbons whose width is the count.
// The geometry comes from sankeyLayout.js, which the image export uses as well.
const props = defineProps({ columns: Array, links: Array, label: String })

const layout = computed(() => computeSankey(props.columns, props.links))
</script>

<template>
  <div class="sankey-scroll">
    <svg class="sankey" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="label">
      <path v-for="r in layout.ribbons" :key="r.key" class="ribbon" :d="r.d" :style="{ stroke: r.color }" :stroke-width="r.w">
        <title>{{ r.from }} → {{ r.to }}: {{ r.value }}</title>
      </path>
      <g v-for="n in layout.nodes" :key="n.id">
        <rect :x="n.x" :y="n.y" :width="NODE_W" :height="n.h" :style="{ fill: n.color }" />
        <text
          :x="n.labelLeft ? n.x - 8 : n.x + NODE_W + 8"
          :y="n.y + n.h / 2"
          :text-anchor="n.labelLeft ? 'end' : 'start'"
          dominant-baseline="middle"
        >
          <tspan class="sankey-name">{{ n.label }}</tspan><tspan class="sankey-n" dx="6">{{ n.value }}</tspan>
        </text>
      </g>
    </svg>
    <ul class="sr-only">
      <li v-for="r in layout.ribbons" :key="r.key">{{ r.from }} → {{ r.to }}: {{ r.value }}</li>
    </ul>
  </div>
</template>
