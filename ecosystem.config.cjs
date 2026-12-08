// PM2: the background worker (the web app keeps running as "dukanigeria").
//   pm2 start ecosystem.config.cjs     (first time)
//   pm2 reload duka-worker             (after a deploy)
// It reads .env from this folder, like the web app.
module.exports = {
  apps: [
    {
      name: "duka-worker",
      script: "node_modules/tsx/dist/cli.mjs",
      args: "--tsconfig tsconfig.json worker/index.ts",
      exec_mode: "fork",
      // Video encoding is the heaviest job; restart if memory ever runs away
      max_memory_restart: "1500M",
      // Give a running job up to a minute to finish on reload
      kill_timeout: 60000,
      env: { NODE_ENV: "production", WORKER_CONCURRENCY: "3" },
    },
  ],
};
