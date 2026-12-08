// Force browser cache reload script
// Run this to add a cache-busting timestamp to your imports

const fs = require('fs');
const path = require('path');

const viteConfigPath = path.join(__dirname, 'vite.config.js');
let config = fs.readFileSync(viteConfigPath, 'utf8');

// Add or update build.rollupOptions.output.entryFileNames with timestamp
const timestamp = Date.now();
console.log(`Adding cache-bust timestamp: ${timestamp}`);

// This will force Vite to regenerate the build with new filenames
if (!config.includes('entryFileNames')) {
  config = config.replace(
    'export default defineConfig({',
    `export default defineConfig({\n  build: {\n    rollupOptions: {\n      output: {\n        entryFileNames: 'assets/[name]-${timestamp}.js',\n        chunkFileNames: 'assets/[name]-${timestamp}.js',\n        assetFileNames: 'assets/[name]-${timestamp}.[ext]'\n      }\n    }\n  },`
  );
  fs.writeFileSync(viteConfigPath, config);
  console.log('✅ Cache-busting config added to vite.config.js');
} else {
  console.log('⚠️ Build config already exists, manual update needed');
}

console.log('\n📋 Next steps:');
console.log('1. Stop the dev server (Ctrl+C)');
console.log('2. Run: npm run dev');
console.log('3. Hard refresh browser: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)');
console.log('4. Or open DevTools > Network tab > Check "Disable cache"');
