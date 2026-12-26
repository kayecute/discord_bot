const http = require('http');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { Client, Events, GatewayIntentBits, ChannelType } = require('discord.js');

const token = process.env.DISCORD_TOKEN?.trim();
if (!token) {
  console.error('[ERROR] Thiếu DISCORD_TOKEN trong file .env');
  process.exit(1);
}

// Tùy chọn: chỉ theo dõi một số phòng cụ thể (ngăn cách bởi dấu phẩy). Để trống = tất cả phòng thoại.
const allowedIds = (process.env.ALLOWED_CHANNEL_IDS || '')
  .split(',')
  .map((id) => id.trim())
  .filter(Boolean);

const updateIntervalMs = Math.max(
  15_000,
  Number(process.env.UPDATE_INTERVAL_SEC || 60) * 1000
);

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});

// channelId -> { startTime: number, timer: NodeJS.Timeout, channelName: string }
const activeRooms = new Map();

function isTrackedChannel(channel) {
  if (!channel || channel.type !== ChannelType.GuildVoice) return false;
  if (allowedIds.length > 0 && !allowedIds.includes(channel.id)) return false;
  return true;
}

function humanCount(channel) {
  return channel.members.filter((m) => !m.user.bot).size;
}

function formatDuration(ms) {
  const totalMin = Math.floor(ms / 60_000);
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

async function setVoiceStatus(channelId, status) {
  await client.rest.put(`/channels/${channelId}/voice-status`, {
    body: { status },
  });
}

async function syncChannel(channel) {
  if (!isTrackedChannel(channel)) return;

  const count = humanCount(channel);

  // Người đầu tiên vào phòng trống -> bắt đầu đếm
  if (count > 0 && !activeRooms.has(channel.id)) {
    const startTime = Date.now();
    const initialStatus = '🟢 Active: 0m';

    try {
      await setVoiceStatus(channel.id, initialStatus);
    } catch (err) {
      console.error(`[ERROR] Không thể đặt voice status cho #${channel.name}:`, err.message);
    }

    const timer = setInterval(async () => {
      const elapsed = formatDuration(Date.now() - startTime);
      const text = `🟢 Active: ${elapsed}`;
      try {
        await setVoiceStatus(channel.id, text);
      } catch (err) {
        console.error(`[ERROR] Lỗi cập nhật status #${channel.name}:`, err.message);
      }
    }, updateIntervalMs);

    activeRooms.set(channel.id, {
      startTime,
      timer,
      channelName: channel.name,
    });
    console.log(`[START] #${channel.name} (${channel.id}) bắt đầu hoạt động.`);
    return;
  }

  // Không còn người trong phòng -> dừng và xóa status
  if (count === 0 && activeRooms.has(channel.id)) {
    const session = activeRooms.get(channel.id);
    clearInterval(session.timer);
    activeRooms.delete(channel.id);

    const total = formatDuration(Date.now() - session.startTime);
    try {
      await setVoiceStatus(channel.id, '');
    } catch (err) {
      console.error(`[ERROR] Không thể xóa voice status cho #${channel.name}:`, err.message);
    }
    console.log(`[STOP] #${channel.name} trống. Tổng thời gian hoạt động: ${total}.`);
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`[READY] Bot đã đăng nhập: ${readyClient.user.tag}`);
  for (const channel of readyClient.channels.cache.values()) {
    await syncChannel(channel);
  }
});

client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
  if (oldState.channelId === newState.channelId) return;
  await syncChannel(oldState.channel);
  await syncChannel(newState.channel);
});

let healthServer = null;
const port = process.env.PORT;
if (port) {
  healthServer = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('OK');
  });
  healthServer.listen(port, '0.0.0.0', () => {
    console.log(`[HTTP] Health check đang chạy tại cổng ${port}`);
  });
}

async function shutdown() {
  console.log('\n[SHUTDOWN] Đang dọn dẹp voice status...');
  const tasks = [];
  for (const [channelId, session] of activeRooms.entries()) {
    clearInterval(session.timer);
    tasks.push(setVoiceStatus(channelId, '').catch(() => {}));
  }
  activeRooms.clear();
  await Promise.all(tasks);
  if (healthServer) healthServer.close();
  client.destroy();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

client.login(token).catch((err) => {
  console.error('[ERROR] Đăng nhập thất bại. Kiểm tra lại DISCORD_TOKEN:', err.message);
  process.exit(1);
});
