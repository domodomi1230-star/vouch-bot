require('dotenv').config();
const fs = require('fs');
const { Client, GatewayIntentBits, SlashCommandBuilder, EmbedBuilder, REST, Routes } = require('discord.js');

const BOT_TOKEN = process.env.BOT_TOKEN;
const GUILD_ID = process.env.GUILD_ID;
const FEEDBACK_CHANNEL_ID = process.env.FEEDBACK_CHANNEL_ID;
const CLIENT_ID = process.env.CLIENT_ID;

const DATA_FILE = './vouches.json';
let vouchData = { count: 0 };
if (fs.existsSync(DATA_FILE)) {
  try { vouchData = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch (e) { console.error('Failed parsing vouches.json', e); }
}
let vouchCount = vouchData.count || 0;

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const commands = [
  new SlashCommandBuilder()
    .setName('vouch')
    .setDescription('Create a vouch feedback')
    .addStringOption(opt =>
      opt.setName('product')
        .setDescription('What product are you vouching for?')
        .setRequired(true))
    .addIntegerOption(opt =>
      opt.setName('stars')
        .setDescription('How many stars (1-5)?')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(5))
].map(c => c.toJSON());

const rest = new REST({ version: '10' }).setToken(BOT_TOKEN);

(async () => {
  try {
    console.log('Registering slash commands...');
    await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: commands },
    );
    console.log('Slash commands registered!');
  } catch (err) {
    console.error('Error registering commands:', err);
  }
})();

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isCommand()) return;
  if (interaction.commandName !== 'vouch') return;

  const product = interaction.options.getString('product');
  const stars = interaction.options.getInteger('stars');

  vouchCount++;
  vouchData.count = vouchCount;
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(vouchData, null, 2)); } catch (e) { console.error('Failed writing vouches.json', e); }

  const starsDisplay = '⭐'.repeat(stars) + '✩'.repeat(5 - stars);
  const ts = Math.floor(Date.now() / 1000);
  const vouchNumber = `#${String(vouchCount).padStart(4, '0')}`;

  const embed = new EmbedBuilder()
    .setColor('#0370ff')
    .setTitle('New vouch created!')
    .setDescription(starsDisplay)
    .addFields(
      { name: 'Product Name:', value: product, inline: false },
      { name: 'Vouch Number:', value: vouchNumber, inline: true },
      { name: 'Vouched by:', value: `<@${interaction.user.id}>`, inline: true },
      { name: 'Vouched at:', value: `<t:${ts}:f>`, inline: false }
    )
    .setFooter({ text: 'Zentry Vouches System' })
    .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }));

  try {
    const channel = await client.channels.fetch(FEEDBACK_CHANNEL_ID);
    await channel.send({ embeds: [embed] });
    await interaction.reply({ content: `Vouch posted in <#${FEEDBACK_CHANNEL_ID}> (${vouchNumber})`, ephemeral: true });
  } catch (err) {
    console.error('Error posting vouch:', err);
    await interaction.reply({ content: 'Failed to post vouch. Check bot permissions and channel ID.', ephemeral: true });
  }
});

client.login(BOT_TOKEN).catch(err => console.error('Login failed:', err));