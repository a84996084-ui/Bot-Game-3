const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require("discord.js");

function execute(client, dbq, has_play, config, utils) {
  const { prefix } = utils;

  client.on('messageCreate', async message => {
    if (message.author.bot) return;

    const commandChannel = await dbq.get(`commandChannel_${message.guild.id}`);
    if (!commandChannel || message.channel.id !== commandChannel) return;

    if (message.content.startsWith(prefix + 'العاب')) {
      const embed = new EmbedBuilder()
        .setAuthor({ 
          name: message.guild.name, // اسم السيرفر
          iconURL: message.guild.iconURL({ dynamic: true }) // صورة السيرفر
        })
        .setThumbnail('https://i.ibb.co/sdDzS7TL/game.png')
        .setTitle("**🎮 Games Commands**")
        .addFields(
          {
            name: "`الألعاب الجماعية`",
            value: `
**${prefix}روليت
${prefix}مافيا
${prefix}سالفة 🆕
${prefix}بومب
${prefix}اكس
${prefix}كراسي
${prefix}اكمل/اضف 🆕
${prefix}حجره**
            `,
            inline: true
          },
          {
            name: "`الألعاب الفردية`",
            value: `
**${prefix}اسرع
${prefix}فكك
${prefix}ترتيب
${prefix}صحح
${prefix}اعكس
${prefix}حرف
${prefix}ادمج
${prefix}ضرب
${prefix}ترجمة
${prefix}عواصم
${prefix}شركه
**
            `,
            inline: true
          },
          {
            name: "`أوامر أخرى`",
            value: `
**${prefix}توب
${prefix}توب [اسم العبة]
${prefix}نقاطي
${prefix}ايفنت
${prefix}تصويت
${prefix}المتجر
${prefix}ايقاف**
            `,
            inline: true
          }
        )
        .setColor("#ffffff");

      const button = new ButtonBuilder()
        .setLabel("Support")
        .setStyle(ButtonStyle.Link)
        .setEmoji("<:Ovre:1449428903734280337>")
        .setURL("https://discord.gg/a2e");

      const row = new ActionRowBuilder().addComponents(button);

      await message.channel.send({
        embeds: [embed],
        components: [row]
      }).catch(error => {
        console.error('❌ Error sending message in al3ab.js:', error.message);
        if (error.code === 50001) {
          message.reply('❌ لا أملك صلاحية إرسال الرسائل في هذه القناة.');
        }
      });
    }
  });
}

module.exports = { execute };
