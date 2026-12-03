// PM2 na VPS: npm run build && pm2 start ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [
    { name: "faro", script: "node_modules/next/dist/bin/next", args: "start -p 3000", env: { NODE_ENV: "production" } },
    { name: "faro-rastro", cwd: "servicos/rastro", script: "npm", args: "start", env: { GOOGLE_MAPS_HEADLESS: "1" } },
    { name: "faro-whatsapp", cwd: "servicos/whatsapp", script: "npm", args: "start" },
    { name: "faro-voz", cwd: "servicos/voz", script: "npm", args: "start" },
  ],
};
