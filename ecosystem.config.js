module.exports = {
  apps: [
    {
      name: 'jalendu-bot',
      script: './index.js',
      kill_timeout: 5000, // Wait up to 5 seconds for shutdown() before SIGKILL
      listen_timeout: 10000,
      autorestart: true,
      watch: false, // Keep false so writing to ./data/*.json doesn't trigger infinite restarts
      max_memory_restart: '300M',
      exp_backoff_restart_delay: 100
    }
  ]
};
