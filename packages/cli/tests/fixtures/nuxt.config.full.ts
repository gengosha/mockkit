export default defineNuxtConfig({
  nitro: {
    output: {
      publicDir: 'build-public',
    },
  },
  dir: {
    public: 'static',
  },
  devServer: {
    port: 4321,
  },
})
