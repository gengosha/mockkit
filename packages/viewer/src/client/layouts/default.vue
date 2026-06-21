<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 antialiased">
    <header class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <h1 class="text-lg font-semibold tracking-tight text-slate-900">MockKit Viewer</h1>
        <span class="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700"> Tailwind OK </span>
      </div>
    </header>
    <main class="mx-auto max-w-5xl px-6 py-8">
      <slot />
    </main>
  </div>
</template>
