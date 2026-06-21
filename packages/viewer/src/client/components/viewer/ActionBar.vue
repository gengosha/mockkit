<template>
  <Teleport to="body">
    <div
      class="absolute bottom-4 left-1/2 z-30 h-[40px] min-w-[400px] -translate-x-1/2 rounded-xl bg-mist-800 px-2 text-white shadow-sm shadow-black/25"
    >
      <slot />
    </div>
  </Teleport>
</template>
