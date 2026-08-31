const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require("discord.js");
const fs = require('fs');
const path = require('path');

function execute(client, dbq, has_play, config, utils) {
  const { prefix, owners, ms } = utils;

  // ═══════════════════════════════════════════════════════════════
  // معالج الأمر الرئيسي
  // ═══════════════════════════════════════════════════════════════

  client.on('messageCreate', async message => {
    if (message.content.startsWith(prefix + 'settings')) {
      if (!owners.includes(message.author.id)) return;
      
      // عرض إعدادات الخادم الحالية
      await showServerSettings(message, dbq);
    }
  });


  // ═══════════════════════════════════════════════════════════════
  // معالج التفاعلات الرئيسي
  // ═══════════════════════════════════════════════════════════════

  client.on('interactionCreate', async interaction => {
    if (!interaction.isStringSelectMenu() && !interaction.isButton()) return;
    if (!owners.includes(interaction.user.id)) return;

    try {
      if (interaction.customId === 'roulette_select') {
        await handleRouletteSettings(interaction, dbq, ms);
      } else if (interaction.customId === 'mafia_select') {
        await handleMafiaSettings(interaction, dbq, ms);
      } else if (interaction.customId === 'bra_select') {
        await handleBraSettings(interaction, dbq, ms);
      } else if (interaction.customId === 'bomb_select') {
        await handleBombSettings(interaction, dbq, ms);
      } else if (interaction.customId === 'setting_select') {
        await handleGeneralSettings(interaction, dbq);
      } else if (interaction.customId === 'powers_select') {
        await handlePowersSettings(interaction, dbq);
      } else if (interaction.customId === 'transfer_select') {
        await handleTransferSettings(interaction, dbq, ms);
      } else if (interaction.customId.startsWith('powers_')) {
        await handlePowersActions(interaction, dbq);
      } else if (interaction.customId.startsWith('transfer_')) {
        await handleTransferActions(interaction, dbq, ms);
      }
    } catch (error) {
      console.error('خطأ في معالجة التفاعل:', error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ حدث خطأ أثناء معالجة طلبك.', ephemeral: true });
      }
    }
  });

  // ═══════════════════════════════════════════════════════════════
  // معالج اختيار الفئات
  // ═══════════════════════════════════════════════════════════════

  async function handleCategorySelection(interaction, dbq, ms) {
    const selectedValue = interaction.values[0];

    // تأجيل الرد للسماح بالوقت الكافي للمعالجة
    await interaction.deferUpdate();

    switch (selectedValue) {
      case 'setting':
        await showGeneralSettings(interaction);
        break;
      case 'roulette':
        await showRouletteSettings(interaction);
        break;
      case 'mafia':
        await showMafiaSettings(interaction);
        break;
      case 'bra':
        await showBraSettings(interaction);
        break;
      case 'bomb':
        await showBombSettings(interaction);
        break;
      case 'chairs':
        await showChairsSettings(interaction, dbq);
        break;
      case 'powers':
        await showPowersSettings(interaction, dbq);
        break;
      case 'transfer':
        await showTransferSettings(interaction, dbq);
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض إعدادات نظام التحويل
  // ═══════════════════════════════════════════════════════════════

  async function showTransferSettings(interaction, dbq) {
    const guildId = interaction.guild.id;
    
    // جلب الإعدادات الحالية
    const transferEnabled = await dbq.get(`transfer_enabled_${guildId}`) !== false;
    const generalEnabled = await dbq.get(`transfer_general_enabled_${guildId}`) !== false;
    const individualEnabled = await dbq.get(`transfer_individual_enabled_${guildId}`) !== false;
    const rouletteEnabled = await dbq.get(`transfer_roulette_enabled_${guildId}`) !== false;
    const maxTransferAmount = await dbq.get(`transfer_max_amount_${guildId}`) || 40;
    const cooldownTime = await dbq.get(`transfer_cooldown_${guildId}`) || 30000;

    // تحويل وقت الكولداون لصيغة مقروءة
    const cooldownMinutes = Math.floor(cooldownTime / 60000);
    const cooldownSeconds = Math.floor((cooldownTime % 60000) / 1000);

    const embed = new EmbedBuilder()
      .setTitle('🔄 إعدادات نظام التحويل المتقدم')
      .setColor(transferEnabled ? '#10B981' : '#EF4444')
      .setDescription(`
**📊 الحالة الحالية للنظام:**
${transferEnabled ? "✅ **نظام التحويل مفعل**" : "❌ **نظام التحويل معطل**"}

**🎯 إعدادات أنواع النقاط:**
🎮 النقاط العامة: ${generalEnabled ? "✅ مفعل" : "❌ معطل"}
🎯 النقاط الفردية: ${individualEnabled ? "✅ مفعل" : "❌ معطل"}
🕹 نقاط الروليت: ${rouletteEnabled ? "✅ مفعل" : "❌ معطل"}

**⚙️ إعدادات النظام:**
💰 الحد الأقصى للتحويل: \`${maxTransferAmount}\` نقطة
⏰ وقت الكولداون: \`${cooldownMinutes}دقيقة ${cooldownSeconds}ثانية\`

**📈 كيفية عمل النظام:**
${transferEnabled ? 
  '• ✅ يمكن للأعضاء استخدام أمر التحويل\n• ✅ تظهر أزرار اختيار نوع النقاط\n• ✅ يتم تطبيق الحد الأقصى والكولداون\n• ✅ إرسال إشعارات للمستقبلين' :
  '• ❌ لا يمكن استخدام أمر التحويل\n• ❌ جميع محاولات التحويل مرفوضة\n• ❌ لا تعمل أي ميزات التحويل'
}

**🔒 القيود الأمنية:**
• منع التحويل للنفس أو البوتات
• التحقق من كفاية النقاط
• نظام كولداون لمنع الإرسال المتكرر
• حد أقصى قابل للتخصيص
      `)
      .setFooter({
        text: 'إدارة شاملة لنظام التحويل',
        iconURL: 'https://cdn.discordapp.com/emojis/1449428903734280337.webp?size=96'
      });

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('transfer_select')
      .setPlaceholder('اختر إعداد التحويل')
      .addOptions([
        {
          label: `${transferEnabled ? '❌ إيقاف' : '✅ تفعيل'} نظام التحويل`,
          description: `${transferEnabled ? 'إيقاف النظام كاملاً' : 'تشغيل النظام للجميع'}`,
          value: 'toggle_system',
          emoji: transferEnabled ? '❌' : '✅'
        },
        {
          label: `${generalEnabled ? '❌ إيقاف' : '✅ تفعيل'} تحويل النقاط العامة`,
          description: `${generalEnabled ? 'منع تحويل النقاط العامة' : 'السماح بتحويل النقاط العامة'}`,
          value: 'toggle_general',
          emoji: '🎮'
        },
        {
          label: `${individualEnabled ? '❌ إيقاف' : '✅ تفعيل'} تحويل النقاط الفردية`,
          description: `${individualEnabled ? 'منع تحويل النقاط الفردية' : 'السماح بتحويل النقاط الفردية'}`,
          value: 'toggle_individual',
          emoji: '🎯'
        },
        {
          label: `${rouletteEnabled ? '❌ إيقاف' : '✅ تفعيل'} تحويل نقاط الروليت`,
          description: `${rouletteEnabled ? 'منع تحويل نقاط الروليت' : 'السماح بتحويل نقاط الروليت'}`,
          value: 'toggle_roulette',
          emoji: '🕹'
        },
        {
          label: '💰 تحديد الحد الأقصى للتحويل',
          description: `الحد الحالي: ${maxTransferAmount} نقطة`,
          value: 'set_max_amount',
          emoji: '💰'
        },
        {
          label: '⏰ تحديد وقت الكولداون',
          description: `الوقت الحالي: ${cooldownMinutes}دقيقة ${cooldownSeconds}ثانية`,
          value: 'set_cooldown',
          emoji: '⏰'
        },
        {
          label: '📊 إحصائيات التحويل',
          description: 'عرض إحصائيات مفصلة للتحويلات',
          value: 'transfer_stats',
          emoji: '📊'
        },
        {
          label: '🔙 العودة للقائمة الرئيسية',
          description: 'الرجوع لاختيار فئة أخرى',
          value: 'back_main',
          emoji: '🔙'
        }
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    await interaction.editReply({ embeds: [embed], components: [row] });
  }

  // ═══════════════════════════════════════════════════════════════
  // معالج إعدادات التحويل
  // ═══════════════════════════════════════════════════════════════

  async function handleTransferSettings(interaction, dbq, ms) {
    const guildId = interaction.guild.id;
    const selectedValue = interaction.values[0];

    switch (selectedValue) {
      case 'toggle_system':
        await toggleTransferSystem(interaction, dbq, guildId);
        break;
      case 'toggle_general':
        await toggleTransferType(interaction, dbq, guildId, 'general', 'النقاط العامة', '🎮');
        break;
      case 'toggle_individual':
        await toggleTransferType(interaction, dbq, guildId, 'individual', 'النقاط الفردية', '🎯');
        break;
      case 'toggle_roulette':
        await toggleTransferType(interaction, dbq, guildId, 'roulette', 'نقاط الروليت', '🕹');
        break;
      case 'set_max_amount':
        await setMaxTransferAmount(interaction, dbq, guildId);
        break;
      case 'set_cooldown':
        await setCooldownTime(interaction, dbq, guildId, ms);
        break;
      case 'transfer_stats':
        await showTransferStats(interaction, dbq, guildId);
        break;
      case 'back_main':
        await showMainMenu(interaction);
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // تفعيل/إيقاف نظام التحويل
  // ═══════════════════════════════════════════════════════════════

  async function toggleTransferSystem(interaction, dbq, guildId) {
    const currentState = await dbq.get(`transfer_enabled_${guildId}`) !== false;
    const newState = !currentState;
    
    await dbq.set(`transfer_enabled_${guildId}`, newState);

    const embed = new EmbedBuilder()
      .setColor(newState ? '#10B981' : '#EF4444')
      .setTitle(`${newState ? '✅ تم تفعيل' : '❌ تم إيقاف'} نظام التحويل`)
      .setDescription(`
**التغييرات المطبقة:**

${newState ? `
✅ **تم تفعيل النظام بنجاح**
• يمكن للأعضاء استخدام أمر التحويل
• ستعمل جميع أنواع النقاط المفعلة
• سيتم تطبيق الحد الأقصى والكولداون
• ستُرسل إشعارات للمستقبلين
• تعمل جميع الميزات الأمنية
` : `
❌ **تم إيقاف النظام**
• لن يعمل أمر التحويل
• ستُرفض جميع محاولات التحويل
• لا تعمل أي ميزات التحويل
• الإعدادات محفوظة (يمكن إعادة التفعيل)
`}

**📊 حالة النظام الجديدة:** ${newState ? '🟢 مفعل' : '🔴 معطل'}
      `)
      .setFooter({ text: 'تم تطبيق الإعدادات على جميع القنوات' });

    await interaction.reply({ embeds: [embed], ephemeral: true });

    setTimeout(async () => {
      await showTransferSettings(interaction, dbq);
    }, 3000);
  }

  // ═══════════════════════════════════════════════════════════════
  // تفعيل/إيقاف نوع معين من النقاط
  // ═══════════════════════════════════════════════════════════════

  async function toggleTransferType(interaction, dbq, guildId, type, typeName, emoji) {
    const currentState = await dbq.get(`transfer_${type}_enabled_${guildId}`) !== false;
    const newState = !currentState;
    
    await dbq.set(`transfer_${type}_enabled_${guildId}`, newState);

    const embed = new EmbedBuilder()
      .setColor(newState ? '#10B981' : '#EF4444')
      .setTitle(`${emoji} ${newState ? 'تم تفعيل' : 'تم إيقاف'} تحويل ${typeName}`)
      .setDescription(`
**📊 التحديث:**
${newState ? `✅ تم تفعيل تحويل ${typeName}` : `❌ تم إيقاف تحويل ${typeName}`}

**🎯 النتيجة:**
${newState ? 
  `• سيظهر زر "${typeName}" في واجهة التحويل\n• يمكن للأعضاء تحويل هذا النوع من النقاط\n• ستطبق جميع القيود والحدود` :
  `• لن يظهر زر "${typeName}" في واجهة التحويل\n• لا يمكن تحويل هذا النوع من النقاط\n• سيتم رفض أي محاولة تحويل`
}
      `)
      .setFooter({ text: 'الإعدادات نافذة فوراً' });

    await interaction.reply({ embeds: [embed], ephemeral: true });

    setTimeout(async () => {
      await showTransferSettings(interaction, dbq);
    }, 2500);
  }

  // ═══════════════════════════════════════════════════════════════
  // تحديد الحد الأقصى للتحويل
  // ═══════════════════════════════════════════════════════════════

  async function setMaxTransferAmount(interaction, dbq, guildId) {
    const currentAmount = await dbq.get(`transfer_max_amount_${guildId}`) || 40;
    
    await interaction.reply({ 
      content: `💰 من فضلك، اكتب الحد الأقصى الجديد للتحويل (الحالي: ${currentAmount}):`, 
      ephemeral: true 
    });
    
    const filter = m => m.author.id === interaction.user.id;
    const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 30000 });

    if (collected.size > 0) {
      const newAmount = parseInt(collected.first().content);
      await collected.first().delete();
      
      if (!isNaN(newAmount) && newAmount > 0 && newAmount <= 1000) {
        await dbq.set(`transfer_max_amount_${guildId}`, newAmount);
        
        const embed = new EmbedBuilder()
          .setColor('#10B981')
          .setTitle('✅ تم تحديد الحد الأقصى للتحويل')
          .setDescription(`
**📊 التحديث:**
💰 الحد الأقصى الجديد: \`${newAmount}\` نقطة
📈 الحد السابق: \`${currentAmount}\` نقطة

**🎯 التأثير:**
• سيتم تطبيق الحد الجديد على جميع التحويلات
• لن يتمكن الأعضاء من تحويل أكثر من ${newAmount} نقطة
• يسري التحديث فوراً على جميع الأوامر
          `)
          .setFooter({ text: 'تم حفظ الإعدادات بنجاح' });
        
        await interaction.followUp({ embeds: [embed], ephemeral: true });
      } else {
        await interaction.followUp({ 
          content: '❌ يرجى إدخال رقم صحيح بين 1-1000.', 
          ephemeral: true 
        });
      }
    } else {
      await interaction.followUp({ 
        content: '⏰ انتهى الوقت المحدد للإدخال.', 
        ephemeral: true 
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // تحديد وقت الكولداون
  // ═══════════════════════════════════════════════════════════════

  async function setCooldownTime(interaction, dbq, guildId, ms) {
    const currentCooldown = await dbq.get(`transfer_cooldown_${guildId}`) || 30000;
    const currentMinutes = Math.floor(currentCooldown / 60000);
    const currentSeconds = Math.floor((currentCooldown % 60000) / 1000);
    
    await interaction.reply({ 
      content: `⏰ من فضلك، اكتب وقت الكولداون الجديد (الحالي: ${currentMinutes}دقيقة ${currentSeconds}ثانية)\nمثال: 1m أو 30s أو 2m30s:`, 
      ephemeral: true 
    });
    
    const filter = m => m.author.id === interaction.user.id;
    const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 30000 });

    if (collected.size > 0) {
      const timeString = collected.first().content.trim();
      await collected.first().delete();
      
      const durationInMillis = ms(timeString);

      if (!durationInMillis || durationInMillis < 10000 || durationInMillis > 3600000) {
        await interaction.followUp({ 
          content: '❌ يرجى تحديد وقت صحيح بين 10 ثوانٍ و60 دقيقة، مثال: `30s` أو `2m` أو `1m30s`.', 
          ephemeral: true 
        });
      } else {
        await dbq.set(`transfer_cooldown_${guildId}`, durationInMillis);
        
        const newMinutes = Math.floor(durationInMillis / 60000);
        const newSeconds = Math.floor((durationInMillis % 60000) / 1000);
        
        const embed = new EmbedBuilder()
          .setColor('#10B981')
          .setTitle('✅ تم تحديد وقت الكولداون')
          .setDescription(`
**📊 التحديث:**
⏰ الوقت الجديد: \`${newMinutes}دقيقة ${newSeconds}ثانية\`
🕐 الوقت السابق: \`${currentMinutes}دقيقة ${currentSeconds}ثانية\`

**🎯 التأثير:**
• سيتم تطبيق الوقت الجديد على جميع التحويلات
• يجب على الأعضاء انتظار هذا الوقت بين التحويلات
• يمنع الإرسال المتكرر ويحافظ على استقرار النظام
          `)
          .setFooter({ text: 'يسري التحديث فوراً' });
        
        await interaction.followUp({ embeds: [embed], ephemeral: true });
      } 
    } else {
      await interaction.followUp({ 
        content: '⏰ انتهى الوقت المحدد للإدخال.', 
        ephemeral: true 
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض إحصائيات التحويل
  // ═══════════════════════════════════════════════════════════════

  async function showTransferStats(interaction, dbq, guildId) {
    // جمع إحصائيات التحويل (يمكن تطويرها حسب الحاجة)
    const transferEnabled = await dbq.get(`transfer_enabled_${guildId}`) !== false;
    const generalEnabled = await dbq.get(`transfer_general_enabled_${guildId}`) !== false;
    const individualEnabled = await dbq.get(`transfer_individual_enabled_${guildId}`) !== false;
    const rouletteEnabled = await dbq.get(`transfer_roulette_enabled_${guildId}`) !== false;
    const maxAmount = await dbq.get(`transfer_max_amount_${guildId}`) || 40;
    const cooldown = await dbq.get(`transfer_cooldown_${guildId}`) || 30000;

    const enabledTypes = [
      generalEnabled && '🎮 النقاط العامة',
      individualEnabled && '🎯 النقاط الفردية', 
      rouletteEnabled && '🕹 نقاط الروليت'
    ].filter(Boolean);

    const embed = new EmbedBuilder()
      .setColor('#3B82F6')
      .setTitle('📊 إحصائيات نظام التحويل')
      .setDescription(`
**📈 حالة النظام:**
🔄 النظام: ${transferEnabled ? '🟢 مفعل' : '🔴 معطل'}
📊 أنواع النقاط المفعلة: \`${enabledTypes.length}/3\`

**🎯 الأنواع المفعلة:**
${enabledTypes.length > 0 ? enabledTypes.join('\n') : '❌ لا توجد أنواع مفعلة'}

**⚙️ إعدادات النظام:**
💰 الحد الأقصى: \`${maxAmount}\` نقطة
⏰ الكولداون: \`${Math.floor(cooldown/60000)}دقيقة ${Math.floor((cooldown%60000)/1000)}ثانية\`

**📋 ملخص الإعدادات:**
• ${transferEnabled ? '✅' : '❌'} النظام العام
• ${generalEnabled ? '✅' : '❌'} النقاط العامة  
• ${individualEnabled ? '✅' : '❌'} النقاط الفردية
• ${rouletteEnabled ? '✅' : '❌'} نقاط الروليت

**🔒 الحماية:**
✅ منع التحويل للنفس
✅ منع التحويل للبوتات  
✅ التحقق من كفاية النقاط
✅ نظام كولداون متقدم
✅ حد أقصى قابل للتخصيص
      `)
      .setFooter({ 
        text: `تم إنشاء التقرير في ${new Date().toLocaleString('ar-SA')}`,
        iconURL: interaction.guild.iconURL() 
      });

    await interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // ═══════════════════════════════════════════════════════════════
  // معالج أزرار التحويل
  // ═══════════════════════════════════════════════════════════════

  async function handleTransferActions(interaction, dbq, ms) {
    const action = interaction.customId.replace('transfer_', '');

    switch (action) {
      case 'confirm_reset':
        await executeTransferReset(interaction, dbq);
        break;
      case 'cancel_reset':
        await interaction.editReply({ 
          content: '❌ تم إلغاء عملية إعادة التعيين.', 
          embeds: [], 
          components: [] 
        });
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض إعدادات البومب
  // ═══════════════════════════════════════════════════════════════

  async function showBombSettings(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('💣 إعدادات لعبة البومب')
      .setColor('#ff0000')
      .setThumbnail('https://cdn.discordapp.com/attachments/1301600906135212106/1321643696604581930/filter.png')
      .setFooter({
        text: 'Winter',
        iconURL: 'https://cdn.discordapp.com/emojis/1449428903734280337.webp?size=96'
      });

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('bomb_select')
      .setPlaceholder('اختر إعداد البومب')
      .addOptions([
        { 
          label: 'تحديد صورة البدء للبومب', 
          description: 'تغيير صورة bomb.png',
          value: 'setbombimage' 
        },
        { 
          label: 'تحديد صورة الراوند للبومب', 
          description: 'تغيير صورة roundbomb.png',
          value: 'setroundbombimage' 
        },
        { 
          label: 'تحديد وقت بدء البومب', 
          description: 'تغيير مدة الانتظار قبل البدء',
          value: 'timerbomb' 
        },
        { 
          label: 'تحديد عدد لاعبين البومب', 
          description: 'الحد الأقصى والأدنى للاعبين',
          value: 'playersbomb' 
        },
        { 
          label: '🔙 العودة للقائمة الرئيسية', 
          value: 'back' 
        },
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    await interaction.editReply({ embeds: [embed], components: [row] });
  }

  // ═══════════════════════════════════════════════════════════════
  // معالج إعدادات البومب
  // ═══════════════════════════════════════════════════════════════

  async function handleBombSettings(interaction, dbq, ms) {
    const guildId = interaction.guild.id;
    const selectedValue = interaction.values[0];

    switch (selectedValue) {
      case 'setbombimage':
        await handleImageUpload(interaction, dbq, 'bombimage', 'صورة بداية البومب');
        break;

      case 'setroundbombimage':
        await handleImageUpload(interaction, dbq, 'roundbombimage', 'صورة راوند البومب');
        break;

      case 'timerbomb':
        await handleTimeInput(interaction, dbq, 'timerbomb', 'وقت انتظار البومب');
        break;

      case 'playersbomb':
        await handleBombPlayersInput(interaction, dbq);
        break;

      case 'back':
        await showMainMenu(interaction);
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // دالة خاصة لإدخال عدد لاعبين البومب
  // ═══════════════════════════════════════════════════════════════

  async function handleBombPlayersInput(interaction, dbq) {
    await interaction.reply({ 
      content: `🔢 من فضلك، اكتب الحد الأدنى لعدد اللاعبين (الحالي: 3):`, 
      ephemeral: true 
    });
    
    const filter = m => m.author.id === interaction.user.id;
    const collectedMin = await interaction.channel.awaitMessages({ filter, max: 1, time: 30000 });

    if (collectedMin.size > 0) {
      const minPlayers = parseInt(collectedMin.first().content);
      await collectedMin.first().delete();
      
      if (!isNaN(minPlayers) && minPlayers > 0 && minPlayers <= 30) {
        await interaction.followUp({ 
          content: `🔢 من فضلك، اكتب الحد الأقصى لعدد اللاعبين (الحالي: 15):`, 
          ephemeral: true 
        });
        
        const collectedMax = await interaction.channel.awaitMessages({ filter, max: 1, time: 30000 });
        
        if (collectedMax.size > 0) {
          const maxPlayers = parseInt(collectedMax.first().content);
          await collectedMax.first().delete();
          
          if (!isNaN(maxPlayers) && maxPlayers >= minPlayers && maxPlayers <= 50) {
            await dbq.set(`bombMinPlayers_${interaction.guild.id}`, minPlayers);
            await dbq.set(`bombMaxPlayers_${interaction.guild.id}`, maxPlayers);
            
            await interaction.followUp({ 
              content: `✅ تم تحديد عدد لاعبين البومب:\n🔹 الحد الأدنى: **${minPlayers}** لاعب\n🔹 الحد الأقصى: **${maxPlayers}** لاعب`, 
              ephemeral: true 
            });
          } else {
            await interaction.followUp({ 
              content: '❌ يرجى إدخال حد أقصى صحيح (يجب أن يكون أكبر من أو يساوي الحد الأدنى وأقل من 51).', 
              ephemeral: true 
            });
          }
        } else {
          await interaction.followUp({ 
            content: '⏰ انتهى الوقت المحدد لإدخال الحد الأقصى.', 
            ephemeral: true 
          });
        }
      } else {
        await interaction.followUp({ 
          content: '❌ يرجى إدخال حد أدنى صحيح بين 1-30.', 
          ephemeral: true 
        });
      }
    } else {
      await interaction.followUp({ 
        content: '⏰ انتهى الوقت المحدد للإدخال.', 
        ephemeral: true 
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض إعدادات الخصائص
  // ═══════════════════════════════════════════════════════════════

  async function showPowersSettings(interaction, dbq) {
    const guildId = interaction.guild.id;
    const powersEnabled = await dbq.get(`powers_enabled_${guildId}`) !== false;
    
    const allData = await dbq.all();
    const powerStats = {
      totalUsers: 0,
      protection: 0,
      bomb: 0,
      counterAttack: 0,
      swap: 0,
      totalPowers: 0
    };

    for (const entry of allData) {
      if (entry.id.startsWith(`powers_${guildId}.`)) {
        powerStats.totalUsers++;
        const powers = entry.value;
        if (powers.protection) { powerStats.protection++; powerStats.totalPowers++; }
        if (powers.bomb > 0) { powerStats.bomb += powers.bomb; powerStats.totalPowers += powers.bomb; }
        if (powers.counterAttack) { powerStats.counterAttack++; powerStats.totalPowers++; }
        if (powers.swap) { powerStats.swap++; powerStats.totalPowers++; }
      }
    }

    const embed = new EmbedBuilder()
      .setTitle('🛒 إدارة نظام الخصائص المتقدم')
      .setColor(powersEnabled ? '#10B981' : '#EF4444')
      .setDescription(`
**📊 الحالة الحالية:**
${powersEnabled ? "✅ **نظام الخصائص مفعل**" : "❌ **نظام الخصائص معطل**"}

**📈 إحصائيات الاستخدام:**
👥 إجمالي المستخدمين: \`${powerStats.totalUsers}\`
🛡️ خصائص الحماية: \`${powerStats.protection}\`
💣 إجمالي القنابل: \`${powerStats.bomb}\`
⚔️ الهجمات المرتدة: \`${powerStats.counterAttack}\`
🔄 خصائص التبديل: \`${powerStats.swap}\`
📦 إجمالي الخصائص: \`${powerStats.totalPowers}\`

**💰 أسعار الخصائص الحالية:**
🛡️ الحماية: \`15 نقطة\`
💣 القنبلة: \`20 نقطة\`
⚔️ الهجمة المرتدة: \`25 نقطة\`
🔄 التبديل: \`30 نقطة\`

**🎮 التأثير على الألعاب:**
${powersEnabled ? 
  '• ✅ تظهر أزرار المتجر والحقيبة والإحصائيات في الروليت\n• ✅ تعمل جميع الخصائص أثناء اللعبة\n• ✅ يمكن للأعضاء شراء واستخدام الخصائص' :
  '• ❌ لا تظهر أزرار المتجر والحقيبة والإحصائيات\n• ❌ لا تعمل أي خصائص أثناء اللعبة\n• ❌ تعمل الألعاب بالنظام التقليدي فقط'
}
      `)
      .setFooter({
        text: 'إدارة متقدمة لنظام الخصائص',
        iconURL: 'https://cdn.discordapp.com/emojis/1449428903734280337.webp?size=96'
      });

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('powers_select')
      .setPlaceholder('اختر إعداد الخصائص')
      .addOptions([
        {
          label: `${powersEnabled ? '❌ إلغاء تفعيل' : '✅ تفعيل'} نظام الخصائص`,
          description: `${powersEnabled ? 'إيقاف النظام كاملاً' : 'تشغيل النظام للجميع'}`,
          value: 'toggle_system',
          emoji: powersEnabled ? '❌' : '✅'
        },
        {
          label: '🔄 إعادة تعيين جميع الخصائص',
          description: 'حذف جميع الخصائص المملوكة في السيرفر',
          value: 'reset_all',
          emoji: '🔄'
        },
        {
          label: '📊 تقرير مفصل للخصائص',
          description: 'عرض تقرير شامل لاستخدام الخصائص',
          value: 'detailed_report',
          emoji: '📊'
        },
        {
          label: '🔙 العودة للقائمة الرئيسية',
          description: 'الرجوع لاختيار فئة أخرى',
          value: 'back_main',
          emoji: '🔙'
        }
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    await interaction.editReply({ embeds: [embed], components: [row] });
  }

  // ═══════════════════════════════════════════════════════════════
  // معالج إعدادات الخصائص
  // ═══════════════════════════════════════════════════════════════

  async function handlePowersSettings(interaction, dbq) {
    const guildId = interaction.guild.id;
    const selectedValue = interaction.values[0];

    switch (selectedValue) {
      case 'toggle_system':
        await togglePowersSystem(interaction, dbq, guildId);
        break;
      case 'reset_all':
        await showResetConfirmation(interaction, dbq, guildId);
        break;
      case 'detailed_report':
        await showDetailedReport(interaction, dbq, guildId);
        break;
      case 'back_main':
        await showMainMenu(interaction);
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // تفعيل/إلغاء نظام الخصائص
  // ═══════════════════════════════════════════════════════════════

  async function togglePowersSystem(interaction, dbq, guildId) {
    const currentState = await dbq.get(`powers_enabled_${guildId}`) !== false;
    const newState = !currentState;
    
    await dbq.set(`powers_enabled_${guildId}`, newState);

    const embed = new EmbedBuilder()
      .setColor(newState ? '#10B981' : '#EF4444')
      .setTitle(`${newState ? '✅ تم تفعيل' : '❌ تم إلغاء تفعيل'} نظام الخصائص`)
      .setDescription(`
**التغييرات المطبقة:**

${newState ? `
✅ **تم تفعيل النظام بنجاح**
• سيظهر زر المتجر في واجهة الروليت
• سيظهر زر الحقيبة للأعضاء
• ستظهر أزرار الإحصائيات
• ستعمل جميع الخصائص أثناء اللعبة
• يمكن للأعضاء شراء خصائص جديدة
• ستظهر أزرار الخصائص للاعب المختار
` : `
❌ **تم إلغاء تفعيل النظام**
• لن يظهر زر المتجر أو الحقيبة أو الإحصائيات
• لن تعمل أي خصائص أثناء اللعبة
• ستعمل الألعاب بالنظام التقليدي فقط
• الخصائص المملوكة محفوظة (لن تُحذف)
• يمكن إعادة التفعيل في أي وقت
`}

**📊 حالة النظام الجديدة:** ${newState ? '🟢 مفعل' : '🔴 معطل'}
      `)
      .setFooter({ text: 'تم تطبيق الإعدادات على جميع القنوات' });

    await interaction.reply({ embeds: [embed], ephemeral: true });

    setTimeout(async () => {
      await showPowersSettings(interaction, dbq);
    }, 3000);
  }

  // ═══════════════════════════════════════════════════════════════
  // تأكيد إعادة التعيين
  // ═══════════════════════════════════════════════════════════════

  async function showResetConfirmation(interaction, dbq, guildId) {
    const embed = new EmbedBuilder()
      .setColor('#EF4444')
      .setTitle('⚠️ تأكيد إعادة التعيين')
      .setDescription(`
**🚨 تحذير: هذا الإجراء لا يمكن التراجع عنه!**

سيتم حذف **جميع الخصائص المملوكة** من كافة الأعضاء في السيرفر:
• 🛡️ جميع خصائص الحماية
• 💣 جميع القنابل المملوكة
• ⚔️ جميع الهجمات المرتدة
• 🔄 جميع خصائص التبديل

**ما لن يتم حذفه:**
✅ النقاط المكتسبة
✅ الإحصائيات الشخصية
✅ إعدادات النظام

**هل أنت متأكد من المتابعة؟**
      `);

    const confirmButton = new ButtonBuilder()
      .setCustomId('powers_confirm_reset')
      .setLabel('🔄 تأكيد الحذف')
      .setStyle(ButtonStyle.Danger);

    const cancelButton = new ButtonBuilder()
      .setCustomId('powers_cancel_reset')
      .setLabel('❌ إلغاء')
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder().addComponents(confirmButton, cancelButton);
    await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  }

  // ═══════════════════════════════════════════════════════════════
  // معالج أزرار الخصائص
  // ═══════════════════════════════════════════════════════════════

  async function handlePowersActions(interaction, dbq) {
    const action = interaction.customId.replace('powers_', '');

    switch (action) {
      case 'confirm_reset':
        await executeReset(interaction, dbq);
        break;
      case 'cancel_reset':
        await interaction.editReply({ 
          content: '❌ تم إلغاء عملية إعادة التعيين.', 
          embeds: [], 
          components: [] 
        });
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // تنفيذ إعادة التعيين
  // ═══════════════════════════════════════════════════════════════

  async function executeReset(interaction, dbq) {
    const guildId = interaction.guild.id;
    
    try {
      const allData = await dbq.all();
      let resetCount = 0;

      for (const entry of allData) {
        if (entry.id.startsWith(`powers_${guildId}.`)) {
          await dbq.delete(entry.id);
          resetCount++;
        }
      }

      const embed = new EmbedBuilder()
        .setColor('#10B981')
        .setTitle('✅ تمت إعادة التعيين بنجاح')
        .setDescription(`
**📊 النتائج:**
🔄 تم حذف خصائص \`${resetCount}\` عضو
⏰ وقت التنفيذ: ${new Date().toLocaleString('ar-SA')}

**✅ ما تم إنجازه:**
• حذف جميع الخصائص المملوكة
• الحفاظ على النقاط والإحصائيات
• إعادة تعيين المتجر لحالته الأولى

**🎮 النتيجة:**
يمكن للأعضاء الآن شراء خصائص جديدة من البداية
        `)
        .setFooter({ text: 'تمت العملية بنجاح' });

      await interaction.editReply({ embeds: [embed], components: [] });

    } catch (error) {
      console.error('خطأ في إعادة التعيين:', error);
      await interaction.editReply({ 
        content: '❌ حدث خطأ أثناء إعادة التعيين. يرجى المحاولة مرة أخرى.', 
        embeds: [], 
        components: [] 
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض التقرير المفصل
  // ═══════════════════════════════════════════════════════════════

  async function showDetailedReport(interaction, dbq, guildId) {
    const allData = await dbq.all();
    const powerStats = {
      users: [],
      totals: { protection: 0, bomb: 0, counterAttack: 0, swap: 0, points: 0 }
    };

    for (const entry of allData) {
      if (entry.id.startsWith(`powers_${guildId}.`)) {
        const userId = entry.id.split('.')[1];
        const powers = entry.value;
        
        const pointsData = await dbq.get(`points_${guildId}.${userId}`) || 0;
        
        powerStats.users.push({
          userId,
          powers,
          points: pointsData,
          totalPowers: (powers.protection ? 1 : 0) + (powers.bomb || 0) + 
                      (powers.counterAttack ? 1 : 0) + (powers.swap ? 1 : 0)
        });

        if (powers.protection) powerStats.totals.protection++;
        if (powers.bomb > 0) powerStats.totals.bomb += powers.bomb;
        if (powers.counterAttack) powerStats.totals.counterAttack++;
        if (powers.swap) powerStats.totals.swap++;
        powerStats.totals.points += pointsData;
      }
    }

    powerStats.users.sort((a, b) => b.totalPowers - a.totalPowers);

    let topUsersText = '';
    const topUsers = powerStats.users.slice(0, 10);
    
    for (let i = 0; i < topUsers.length; i++) {
      const user = topUsers[i];
      const emoji = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '🏅';
      topUsersText += `${emoji} <@${user.userId}>: \`${user.totalPowers}\` خصائص (\`${user.points}\` نقطة)\n`;
    }

    const embed = new EmbedBuilder()
      .setColor('#3B82F6')
      .setTitle('📊 التقرير المفصل لنظام الخصائص')
      .setDescription(`
**📈 الإحصائيات العامة:**
👥 إجمالي المستخدمين: \`${powerStats.users.length}\`
💰 إجمالي النقاط: \`${powerStats.totals.points.toLocaleString()}\`

**🎯 توزيع الخصائص:**
🛡️ الحماية: \`${powerStats.totals.protection}\`
💣 القنابل: \`${powerStats.totals.bomb}\`
⚔️ الهجمة المرتدة: \`${powerStats.totals.counterAttack}\`
🔄 التبديل: \`${powerStats.totals.swap}\`

**🏆 أكثر الأعضاء امتلاكاً للخصائص:**
${topUsersText || 'لا يوجد أعضاء بخصائص حالياً'}
      `)
      .setFooter({ 
        text: `تم إنشاء التقرير في ${new Date().toLocaleString('ar-SA')}`,
        iconURL: interaction.guild.iconURL() 
      });

    await interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض القائمة الرئيسية
  // ═══════════════════════════════════════════════════════════════

  async function showMainMenu(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('⚙️ لوحة التحكم الإدارية')
      .setThumbnail('https://cdn.discordapp.com/attachments/1301600906135212106/1321636274217549824/filter.png')
      .setColor('#ffffff')
      .setFooter({
        text: 'ovre Control Panel',
        iconURL: 'https://cdn.discordapp.com/emojis/1449428903734280337.webp?size=96'
      })
      .setDescription('**اختر الفئة للتحكم بالإعدادات المطلوبة**\n\n🔧 الإعدادات العامة\n🎯 إعدادات الألعاب\n🛒 إعدادات الخصائص المتقدمة\n🔄 إعدادات التحويل');

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('category_select')
      .setPlaceholder('اختر فئة الإعدادات')
      .addOptions([
        {
          label: '🔧 الإعدادات العامة',
          description: 'إعدادات أساسية للبوت',
          value: 'setting',
        },
        {
          label: '🎯 إعدادات الروليت',
          description: 'التحكم في لعبة الروليت',
          value: 'roulette',
        },
        {
          label: '🕵️ إعدادات المافيا',
          description: 'التحكم في لعبة المافيا',
          value: 'mafia',
        },
        {
          label: '💬 إعدادات برا السالفة',
          description: 'التحكم في لعبة برا السالفة',
          value: 'bra',
        },
        {
          label: '🛒 إعدادات الخصائص',
          description: 'إدارة متجر الخصائص والقدرات',
          value: 'powers',
        },
        {
          label: '🔄 إعدادات التحويل',
          description: 'التحكم في نظام تحويل النقاط',
          value: 'transfer',
        },
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    await interaction.editReply({ embeds: [embed], components: [row] });
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض الإعدادات العامة
  // ═══════════════════════════════════════════════════════════════

  async function showGeneralSettings(interaction) {
    try {
      const commandChannel = await dbq.get(`smchannel_${interaction.guild.id}`);
      const managerRole = await dbq.get(`managergamess_${interaction.guild.id}`);
      
      // إحصائيات عامة
      const trapGamesData = await dbq.get(`trapgames_${interaction.guild.id}`) || {};
      const hideGamesData = await dbq.get(`hidegames_${interaction.guild.id}`) || {};
      const chairsGamesData = await dbq.get(`chairsgames_${interaction.guild.id}`) || {};
      const totalTrapGames = Object.values(trapGamesData).reduce((a, b) => a + b, 0);
      const totalHideGames = Object.values(hideGamesData).reduce((a, b) => a + b, 0);
      const totalChairsGames = Object.values(chairsGamesData).reduce((a, b) => a + b, 0);

    const embed = new EmbedBuilder()
        .setTitle("⚙️ الإعدادات العامة")
        .setColor("#2F3136")
        .addFields([
          { name: "🎮 روم الألعاب", value: commandChannel ? `<#${commandChannel}>` : "غير محددة", inline: true },
          { name: "👨‍💼 المنجر المدير", value: managerRole ? `<@&${managerRole}>` : "غير محددة", inline: true },
          { name: "📊 إجمالي الألعاب", value: `💣 الألغام: ${totalTrapGames}\n🫥 الاختباء: ${totalHideGames}\n🪑 الكراسي: ${totalChairsGames}`, inline: true }
        ])
        .setFooter({ text: "إدارة الإعدادات العامة والنسخ الاحتياطية" });

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('general_select')
      .setPlaceholder('اختر الإعداد المطلوب')
      .addOptions([
        { label: 'تحديد شات الألعاب الفردية', value: 'sichannel' },
        { label: 'تحديد شات الألعاب الجماعية', value: 'smchannel' },
        { label: 'تحديد من يستطيع تشغيل الألعاب الجماعية', value: 'smgamesmu' },
        { label: 'تحديد من يستطيع تشغيل الألعاب الفردية', value: 'smrofr' },
        { label: 'تحديد صورة الفوز', value: 'sbwinner' },
        { label: 'تحديد خلفية الألعاب الفردية', value: 'sbgrouns' },
        { label: 'تحديد خلفية أمر الأعلام والشركات', value: 'sbimagecf' },
          { label: 'أفضل اللاعبين', value: 'top_players' },
          { label: 'نسخ احتياطي', value: 'backup_data' },
          { label: 'استيراد إعدادات', value: 'import_settings' },
          { label: 'مسح جميع البيانات', value: 'clear_all_data' },
        { label: '🔙 العودة للقائمة الرئيسية', value: 'back' },
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);
      await interaction.editReply({ embeds: [embed], components: [row] });

      const filter = i => i.user.id === interaction.user.id;
      const collector = interaction.message.createMessageComponentCollector({ filter, time: 300000 });

      collector.on('collect', async inter => {
        await handleGeneralSettingSelection(inter, dbq);
      });

    } catch (error) {
      console.error('Error showing general settings:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ | حدث خطأ أثناء عرض الإعدادات العامة.', ephemeral: true });
        } else {
          await interaction.reply({ content: '❌ | حدث خطأ أثناء عرض الإعدادات العامة.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // معالجة اختيارات الإعدادات العامة
  // ═══════════════════════════════════════════════════════════════

  async function handleGeneralSettingSelection(interaction, dbq) {
    try {
      // تأجيل الرد للتفاعلات الجديدة
      if (interaction.isButton() && !interaction.deferred && !interaction.replied) {
        await interaction.deferUpdate();
      }

      const selectedValue = interaction.values[0];

      switch (selectedValue) {
        case 'sichannel':
          await promptForChannel(interaction, dbq, 'commandChannel');
          break;
        case 'smchannel':
          await promptForChannel(interaction, dbq, 'smchannel');
          break;
        case 'smgamesmu':
          await promptForRole(interaction, dbq, 'managergamess');
          break;
        case 'smrofr':
          await promptForRole(interaction, dbq, 'managergamesfr');
          break;
        case 'sbwinner':
          await promptForImage(interaction, dbq, 'messageimage', 'صورة الفوز');
          break;
        case 'sbgrouns':
          await promptForImage(interaction, dbq, 'grounsimage', 'خلفية الألعاب الفردية');
          break;
        case 'sbimagecf':
          await promptForImage(interaction, dbq, 'imagecf', 'خلفية الأعلام والشركات');
          break;
        case 'top_players':
          await showTopPlayers(interaction, dbq);
          break;
        case 'backup_data':
          await createBackup(interaction, dbq);
          break;
        case 'import_settings':
          await promptForImport(interaction, dbq);
          break;
        case 'clear_all_data':
          await confirmClearAllData(interaction, dbq);
          break;
        case 'back':
          await showServerSettingsFromInteraction(interaction, dbq);
          break;
      }
    } catch (error) {
      console.error('Error handling general setting selection:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ | حدث خطأ أثناء معالجة الاختيار.', ephemeral: true });
        } else {
          await interaction.reply({ content: '❌ | حدث خطأ أثناء معالجة الاختيار.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // دوال مساعدة للإعدادات العامة
  // ═══════════════════════════════════════════════════════════════

  async function promptForChannel(interaction, dbq, settingType) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({
          content: '📺 **تحديد القناة**\n\nاختر إحدى الطرق التالية:\n\n1️⃣ منشن القناة في رسالة\n2️⃣ اكتب ID القناة\n3️⃣ اكتب "current" لاستخدام القناة الحالية\n\n*لديك 60 ثانية*',
          embeds: [],
          components: []
        });
      } else {
        await interaction.reply({
          content: '📺 **تحديد القناة**\n\nاختر إحدى الطرق التالية:\n\n1️⃣ منشن القناة في رسالة\n2️⃣ اكتب ID القناة\n3️⃣ اكتب "current" لاستخدام القناة الحالية\n\n*لديك 60 ثانية*',
          ephemeral: true
        });
      }

      const filter = m => m.author.id === interaction.user.id && m.channel.id === interaction.channel.id;
      const collector = interaction.channel.createMessageCollector({ filter, max: 1, time: 60000 });

      collector.on('collect', async message => {
        let channelId = null;

        if (message.content.toLowerCase() === 'current') {
          channelId = message.channel.id;
        } else if (message.mentions.channels.size > 0) {
          channelId = message.mentions.channels.first().id;
        } else if (/^\d{17,19}$/.test(message.content)) {
          channelId = message.content;
        } else {
          await message.reply('❌ | تنسيق غير صحيح. استخدم منشن القناة أو ID أو "current".');
          await message.delete().catch(() => {});
          return;
        }

        // التحقق من وجود القناة
        const channel = interaction.guild.channels.cache.get(channelId);
        if (!channel) {
          await message.reply('❌ | لا يمكن العثور على هذه القناة.');
          await message.delete().catch(() => {});
          return;
        }

        await dbq.set(`${settingType}_${interaction.guild.id}`, channelId);
        await message.reply(`✅ | تم تحديد القناة إلى ${channel}.`);
        await message.delete().catch(() => {});
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.followUp({ content: '⏰ | انتهى الوقت المحدد لتحديد القناة.', ephemeral: true });
        }
      });

    } catch (error) {
      console.error('Error prompting for channel:', error);
      await interaction.followUp({ content: '❌ | حدث خطأ أثناء تحديد القناة.', ephemeral: true });
    }
  }

  async function promptForRole(interaction, dbq, settingType) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({
          content: '👨‍💼 **تحديد الرتبة**\n\nاختر إحدى الطرق التالية:\n\n1️⃣ منشن الرتبة في رسالة\n2️⃣ اكتب ID الرتبة\n3️⃣ اكتب اسم الرتبة\n\n*لديك 60 ثانية*',
          embeds: [],
          components: []
        });
      } else {
        await interaction.reply({
          content: '👨‍💼 **تحديد الرتبة**\n\nاختر إحدى الطرق التالية:\n\n1️⃣ منشن الرتبة في رسالة\n2️⃣ اكتب ID الرتبة\n3️⃣ اكتب اسم الرتبة\n\n*لديك 60 ثانية*',
          ephemeral: true
        });
      }

      const filter = m => m.author.id === interaction.user.id && m.channel.id === interaction.channel.id;
      const collector = interaction.channel.createMessageCollector({ filter, max: 1, time: 60000 });

      collector.on('collect', async message => {
        let roleId = null;
        let role = null;

        if (message.mentions.roles.size > 0) {
          role = message.mentions.roles.first();
          roleId = role.id;
        } else if (/^\d{17,19}$/.test(message.content)) {
          role = interaction.guild.roles.cache.get(message.content);
          roleId = message.content;
        } else {
          role = interaction.guild.roles.cache.find(r => r.name.toLowerCase() === message.content.toLowerCase());
          if (role) roleId = role.id;
        }

        if (!role) {
          await message.reply('❌ | لا يمكن العثور على هذه الرتبة.');
          await message.delete().catch(() => {});
          return;
        }

        await dbq.set(`${settingType}_${interaction.guild.id}`, roleId);
        await message.reply(`✅ | تم تحديد الرتبة إلى ${role}.`);
        await message.delete().catch(() => {});
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.followUp({ content: '⏰ | انتهى الوقت المحدد لتحديد الرتبة.', ephemeral: true });
        }
      });

    } catch (error) {
      console.error('Error prompting for role:', error);
      await interaction.followUp({ content: '❌ | حدث خطأ أثناء تحديد الرتبة.', ephemeral: true });
    }
  }

  async function promptForImage(interaction, dbq, imageType, imageName) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({
          content: `🖼️ **${imageName}**\n\n📤 أرفق صورة جديدة في رسالة خلال 60 ثانية\n\n**متطلبات الصورة:**\n• الأبعاد المفضلة: 800x600 أو أكبر\n• الصيغة: PNG, JPG, GIF\n• الحجم الأقصى: 8MB\n\n*أو اكتب "حذف" لاستخدام الصورة الافتراضية*`,
          embeds: [],
          components: []
        });
      } else {
        await interaction.reply({
          content: `🖼️ **${imageName}**\n\n📤 أرفق صورة جديدة في رسالة خلال 60 ثانية\n\n**متطلبات الصورة:**\n• الأبعاد المفضلة: 800x600 أو أكبر\n• الصيغة: PNG, JPG, GIF\n• الحجم الأقصى: 8MB\n\n*أو اكتب "حذف" لاستخدام الصورة الافتراضية*`,
          ephemeral: true
        });
      }

      const filter = m => m.author.id === interaction.user.id && m.channel.id === interaction.channel.id;
      const collector = interaction.channel.createMessageCollector({ filter, max: 1, time: 60000 });

      collector.on('collect', async message => {
        if (message.content.toLowerCase() === 'حذف') {
          // حذف الصورة المخصصة
          const imagePath = `./imager/${imageType}_${interaction.guild.id}.png`;
          if (fs.existsSync(imagePath)) {
            fs.unlinkSync(imagePath);
            await message.reply('✅ | تم حذف الصورة المخصصة. سيتم استخدام الصورة الافتراضية.');
          } else {
            await message.reply('❌ | لا توجد صورة مخصصة لحذفها.');
          }
          await message.delete().catch(() => {});
          return;
        }

        if (message.attachments.size === 0) {
          await message.reply('❌ | يجب إرفاق صورة مع الرسالة.');
          return;
        }

        const attachment = message.attachments.first();
        
        // فحص نوع الملف
        if (!attachment.contentType || !attachment.contentType.startsWith('image/')) {
          await message.reply('❌ | يجب أن يكون الملف المرفق صورة.');
          return;
        }

        // فحص حجم الملف (8MB)
        if (attachment.size > 8 * 1024 * 1024) {
          await message.reply('❌ | حجم الصورة كبير جداً. الحد الأقصى 8MB.');
          return;
        }

        try {
          // تحميل وحفظ الصورة
          const response = await fetch(attachment.url);
          const buffer = await response.buffer();
          
          // إنشاء مجلد imager إذا لم يكن موجوداً
          if (!fs.existsSync('./imager')) {
            fs.mkdirSync('./imager');
          }

          const imagePath = `./imager/${imageType}_${interaction.guild.id}.png`;
          fs.writeFileSync(imagePath, buffer);

          await message.reply(`✅ | تم حفظ ${imageName} بنجاح.`);
          
        } catch (error) {
          console.error('Error saving image:', error);
          await message.reply('❌ | حدث خطأ أثناء حفظ الصورة.');
        }

        await message.delete().catch(() => {});
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.followUp({ content: '⏰ | انتهى الوقت المحدد لرفع الصورة.', ephemeral: true });
        }
      });

    } catch (error) {
      console.error('Error prompting for image:', error);
      await interaction.followUp({ content: '❌ | حدث خطأ أثناء طلب الصورة.', ephemeral: true });
    }
  }

  async function showTopPlayers(interaction, dbq) {
    try {
      const trapWinsData = await dbq.get(`trapwins_${interaction.guild.id}`) || {};
      const hideWinsData = await dbq.get(`hidewins_${interaction.guild.id}`) || {};
      const chairsWinsData = await dbq.get(`chairswins_${interaction.guild.id}`) || {};
      const groupPointsData = await dbq.get(`groupgamepoints_${interaction.guild.id}`) || {};

      // أفضل لاعبي الألغام
      const topTrapPlayers = Object.entries(trapWinsData)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5);

      // أفضل لاعبي الاختباء
      const topHidePlayers = Object.entries(hideWinsData)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5);

      // أفضل لاعبي الكراسي
      const topChairsPlayers = Object.entries(chairsWinsData)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5);

      // أفضل النقاط الجماعية
      const topPointsPlayers = Object.entries(groupPointsData)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5);

      const embed = new EmbedBuilder()
        .setTitle("🏆 أفضل اللاعبين")
        .setColor("#FFD700")
        .setFooter({ text: "إحصائيات السيرفر" });

      if (topTrapPlayers.length > 0) {
        const trapList = await Promise.all(topTrapPlayers.map(async ([userId, wins], index) => {
          const user = await interaction.client.users.fetch(userId).catch(() => null);
          const userName = user ? user.displayName : 'مستخدم محذوف';
          return `${index + 1}. **${userName}** - ${wins} انتصار`;
        }));
        embed.addFields({ name: "💣 أفضل لاعبي الألغام", value: trapList.join('\n') || 'لا توجد بيانات', inline: true });
      }

      if (topHidePlayers.length > 0) {
        const hideList = await Promise.all(topHidePlayers.map(async ([userId, wins], index) => {
          const user = await interaction.client.users.fetch(userId).catch(() => null);
          const userName = user ? user.displayName : 'مستخدم محذوف';
          return `${index + 1}. **${userName}** - ${wins} انتصار`;
        }));
        embed.addFields({ name: "🫥 أفضل لاعبي الاختباء", value: hideList.join('\n') || 'لا توجد بيانات', inline: true });
      }

      if (topChairsPlayers.length > 0) {
        const chairsList = await Promise.all(topChairsPlayers.map(async ([userId, wins], index) => {
          const user = await interaction.client.users.fetch(userId).catch(() => null);
          const userName = user ? user.displayName : 'مستخدم محذوف';
          return `${index + 1}. **${userName}** - ${wins} انتصار`;
        }));
        embed.addFields({ name: "🪑 أفضل لاعبي الكراسي", value: chairsList.join('\n') || 'لا توجد بيانات', inline: true });
      }

      if (topPointsPlayers.length > 0) {
        const pointsList = await Promise.all(topPointsPlayers.map(async ([userId, points], index) => {
          const user = await interaction.client.users.fetch(userId).catch(() => null);
          const userName = user ? user.displayName : 'مستخدم محذوف';
          return `${index + 1}. **${userName}** - ${points} نقطة`;
        }));
        embed.addFields({ name: "🎮 أعلى النقاط الجماعية", value: pointsList.join('\n') || 'لا توجد بيانات', inline: false });
      }

      if (topTrapPlayers.length === 0 && topHidePlayers.length === 0 && topChairsPlayers.length === 0 && topPointsPlayers.length === 0) {
        embed.setDescription('❌ لا توجد إحصائيات متاحة بعد.');
      }

      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({ embeds: [embed], components: [] });
      } else {
        await interaction.reply({ embeds: [embed], ephemeral: true });
      }

    } catch (error) {
      console.error('Error showing top players:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ | حدث خطأ أثناء جلب إحصائيات اللاعبين.', ephemeral: true });
        } else {
          await interaction.reply({ content: '❌ | حدث خطأ أثناء جلب إحصائيات اللاعبين.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }

  async function createBackup(interaction, dbq) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({ content: '💾 جاري إنشاء النسخة الاحتياطية...', embeds: [], components: [] });
      } else {
        await interaction.reply({ content: '💾 جاري إنشاء النسخة الاحتياطية...', ephemeral: true });
      }

      const backupData = {
        timestamp: new Date().toISOString(),
        guildId: interaction.guild.id,
        guildName: interaction.guild.name,
        trapSettings: {
          maxPlayers: await dbq.get(`trap_maxplayers_${interaction.guild.id}`) || 15,
          minPlayers: await dbq.get(`trap_minplayers_${interaction.guild.id}`) || 3,
          gameTime: await dbq.get(`trap_gametime_${interaction.guild.id}`) || 30,
        },
        hideSettings: {
          maxPlayers: await dbq.get(`hide_maxplayers_${interaction.guild.id}`) || 10,
          minPlayers: await dbq.get(`hide_minplayers_${interaction.guild.id}`) || 3,
          hideTime: await dbq.get(`hide_hidetime_${interaction.guild.id}`) || 30,
          seekTime: await dbq.get(`hide_seektime_${interaction.guild.id}`) || 60,
          maxAttempts: await dbq.get(`hide_maxattempts_${interaction.guild.id}`) || 3,
        },
        chairsSettings: {
          maxPlayers: await dbq.get(`chairs_maxplayers_${interaction.guild.id}`) || 20,
          minPlayers: await dbq.get(`chairs_minplayers_${interaction.guild.id}`) || 3,
          roundTime: await dbq.get(`chairs_roundtime_${interaction.guild.id}`) || 10,
        },
        generalSettings: {
          commandChannel: await dbq.get(`smchannel_${interaction.guild.id}`),
          managerRole: await dbq.get(`managergamess_${interaction.guild.id}`),
        },
        statistics: {
          trapWins: await dbq.get(`trapwins_${interaction.guild.id}`) || {},
          trapGames: await dbq.get(`trapgames_${interaction.guild.id}`) || {},
          hideWins: await dbq.get(`hidewins_${interaction.guild.id}`) || {},
          hideGames: await dbq.get(`hidegames_${interaction.guild.id}`) || {},
          chairsWins: await dbq.get(`chairswins_${interaction.guild.id}`) || {},
          chairsGames: await dbq.get(`chairsgames_${interaction.guild.id}`) || {},
          groupGamePoints: await dbq.get(`groupgamepoints_${interaction.guild.id}`) || {},
        }
      };

      const backupJson = JSON.stringify(backupData, null, 2);
      const backupBuffer = Buffer.from(backupJson, 'utf8');
      
      const filename = `games_backup_${interaction.guild.id}_${Date.now()}.json`;
      const attachment = new AttachmentBuilder(backupBuffer, { name: filename });

      await interaction.editReply({
        content: '✅ **تم إنشاء النسخة الاحتياطية بنجاح!**\n\n📁 احفظ هذا الملف في مكان آمن\n🔄 يمكنك استخدامه لاستعادة البيانات لاحقاً',
        files: [attachment]
      });

    } catch (error) {
      console.error('Error creating backup:', error);
      await interaction.editReply({ content: '❌ | حدث خطأ أثناء إنشاء النسخة الاحتياطية.' });
    }
  }

  async function promptForImport(interaction, dbq) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({
          content: '📥 **استيراد إعدادات**\n\n📎 أرفق ملف النسخة الاحتياطية (.json) في رسالة خلال 60 ثانية\n\n⚠️ **تحذير:** سيتم استبدال الإعدادات الحالية',
          embeds: [],
          components: []
        });
      } else {
        await interaction.reply({
          content: '📥 **استيراد إعدادات**\n\n📎 أرفق ملف النسخة الاحتياطية (.json) في رسالة خلال 60 ثانية\n\n⚠️ **تحذير:** سيتم استبدال الإعدادات الحالية',
          ephemeral: true
        });
      }

      const filter = m => m.author.id === interaction.user.id && m.channel.id === interaction.channel.id;
      const collector = interaction.channel.createMessageCollector({ filter, max: 1, time: 60000 });

      collector.on('collect', async message => {
        if (message.attachments.size === 0) {
          await message.reply('❌ | يجب إرفاق ملف النسخة الاحتياطية.');
          await message.delete().catch(() => {});
          return;
        }

        const attachment = message.attachments.first();
        
        if (!attachment.name.endsWith('.json')) {
          await message.reply('❌ | يجب أن يكون الملف بصيغة JSON.');
          await message.delete().catch(() => {});
          return;
        }

        try {
          const response = await fetch(attachment.url);
          const backupText = await response.text();
          const backupData = JSON.parse(backupText);

          // التحقق من صحة البيانات
          if (!backupData.trapSettings || !backupData.hideSettings || !backupData.chairsSettings) {
            await message.reply('❌ | ملف النسخة الاحتياطية غير صحيح.');
            await message.delete().catch(() => {});
            return;
          }

          // استيراد الإعدادات
          await importBackupData(interaction.guild.id, backupData, dbq);

          await message.reply('✅ | تم استيراد الإعدادات بنجاح.');

        } catch (error) {
          console.error('Error importing settings:', error);
          await message.reply('❌ | حدث خطأ أثناء استيراد الإعدادات.');
        }

        await message.delete().catch(() => {});
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.followUp({ content: '⏰ | انتهى الوقت المحدد لرفع الملف.', ephemeral: true });
        }
      });

    } catch (error) {
      console.error('Error prompting for import:', error);
      await interaction.followUp({ content: '❌ | حدث خطأ أثناء طلب الاستيراد.', ephemeral: true });
    }
  }

  async function confirmClearAllData(interaction, dbq) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({
          content: '🚨 **تحذير: مسح جميع البيانات**\n\n⚠️ هذا الإجراء سيحذف:\n• جميع إحصائيات اللاعبين\n• جميع النقاط الجماعية\n• جميع الإعدادات المخصصة\n• جميع الصور المخصصة\n\n**هذا الإجراء لا يمكن التراجع عنه!**\n\n*اكتب "مسح نهائي" للتأكيد أو "إلغاء" للإلغاء*',
          embeds: [],
          components: []
        });
      } else {
        await interaction.reply({
          content: '🚨 **تحذير: مسح جميع البيانات**\n\n⚠️ هذا الإجراء سيحذف:\n• جميع إحصائيات اللاعبين\n• جميع النقاط الجماعية\n• جميع الإعدادات المخصصة\n• جميع الصور المخصصة\n\n**هذا الإجراء لا يمكن التراجع عنه!**\n\n*اكتب "مسح نهائي" للتأكيد أو "إلغاء" للإلغاء*',
          ephemeral: true
        });
      }

      const filter = m => m.author.id === interaction.user.id && m.channel.id === interaction.channel.id;
      const collector = interaction.channel.createMessageCollector({ filter, max: 1, time: 60000 });

      collector.on('collect', async message => {
        if (message.content.toLowerCase() === 'مسح نهائي') {
          try {
            // مسح بيانات الألغام
            await dbq.delete(`trapwins_${interaction.guild.id}`);
            await dbq.delete(`trapgames_${interaction.guild.id}`);
            await dbq.delete(`trap_maxplayers_${interaction.guild.id}`);
            await dbq.delete(`trap_minplayers_${interaction.guild.id}`);
            await dbq.delete(`trap_gametime_${interaction.guild.id}`);

            // مسح بيانات الاختباء
            await dbq.delete(`hidewins_${interaction.guild.id}`);
            await dbq.delete(`hidegames_${interaction.guild.id}`);
            await dbq.delete(`hide_maxplayers_${interaction.guild.id}`);
            await dbq.delete(`hide_minplayers_${interaction.guild.id}`);
            await dbq.delete(`hide_hidetime_${interaction.guild.id}`);
            await dbq.delete(`hide_seektime_${interaction.guild.id}`);
            await dbq.delete(`hide_maxattempts_${interaction.guild.id}`);

            // مسح بيانات الكراسي
            await dbq.delete(`chairswins_${interaction.guild.id}`);
            await dbq.delete(`chairsgames_${interaction.guild.id}`);
            await dbq.delete(`chairs_maxplayers_${interaction.guild.id}`);
            await dbq.delete(`chairs_minplayers_${interaction.guild.id}`);
            await dbq.delete(`chairs_roundtime_${interaction.guild.id}`);

            // مسح النقاط الجماعية
            await dbq.delete(`groupgamepoints_${interaction.guild.id}`);

            // مسح الصور المخصصة
            const imagesToDelete = [
              `./imager/trapimage_${interaction.guild.id}.png`,
              `./imager/hideimage_${interaction.guild.id}.png`,
              `./imager/chairsimage_${interaction.guild.id}.png`,
              `./imager/messageimage_${interaction.guild.id}.png`
            ];

            imagesToDelete.forEach(imagePath => {
              if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
              }
            });

            await message.reply('✅ | تم مسح جميع البيانات بنجاح.');

          } catch (error) {
            console.error('Error clearing all data:', error);
            await message.reply('❌ | حدث خطأ أثناء مسح البيانات.');
          }
        } else {
          await message.reply('❌ | تم إلغاء العملية.');
        }
        await message.delete().catch(() => {});
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.followUp({ content: '⏰ | انتهى الوقت المحدد للتأكيد.', ephemeral: true });
        }
      });

    } catch (error) {
      console.error('Error confirming clear all data:', error);
      await interaction.followUp({ content: '❌ | حدث خطأ أثناء التأكيد.', ephemeral: true });
    }
  }

  async function importBackupData(guildId, backupData, dbq) {
    try {
      // استيراد إعدادات الألغام
      if (backupData.trapSettings) {
        await dbq.set(`trap_maxplayers_${guildId}`, backupData.trapSettings.maxPlayers);
        await dbq.set(`trap_minplayers_${guildId}`, backupData.trapSettings.minPlayers);
        await dbq.set(`trap_gametime_${guildId}`, backupData.trapSettings.gameTime);
      }

      // استيراد إعدادات الاختباء
      if (backupData.hideSettings) {
        await dbq.set(`hide_maxplayers_${guildId}`, backupData.hideSettings.maxPlayers);
        await dbq.set(`hide_minplayers_${guildId}`, backupData.hideSettings.minPlayers);
        await dbq.set(`hide_hidetime_${guildId}`, backupData.hideSettings.hideTime);
        await dbq.set(`hide_seektime_${guildId}`, backupData.hideSettings.seekTime);
        await dbq.set(`hide_maxattempts_${guildId}`, backupData.hideSettings.maxAttempts);
      }

      // استيراد إعدادات الكراسي
      if (backupData.chairsSettings) {
        await dbq.set(`chairs_maxplayers_${guildId}`, backupData.chairsSettings.maxPlayers);
        await dbq.set(`chairs_minplayers_${guildId}`, backupData.chairsSettings.minPlayers);
        await dbq.set(`chairs_roundtime_${guildId}`, backupData.chairsSettings.roundTime);
      }

      // استيراد الإعدادات العامة
      if (backupData.generalSettings) {
        if (backupData.generalSettings.commandChannel) {
          await dbq.set(`smchannel_${guildId}`, backupData.generalSettings.commandChannel);
        }
        if (backupData.generalSettings.managerRole) {
          await dbq.set(`managergamess_${guildId}`, backupData.generalSettings.managerRole);
        }
      }

      // استيراد الإحصائيات (اختياري)
      if (backupData.statistics) {
        if (backupData.statistics.trapWins) {
          await dbq.set(`trapwins_${guildId}`, backupData.statistics.trapWins);
        }
        if (backupData.statistics.trapGames) {
          await dbq.set(`trapgames_${guildId}`, backupData.statistics.trapGames);
        }
        if (backupData.statistics.hideWins) {
          await dbq.set(`hidewins_${guildId}`, backupData.statistics.hideWins);
        }
        if (backupData.statistics.hideGames) {
          await dbq.set(`hidegames_${guildId}`, backupData.statistics.hideGames);
        }
        if (backupData.statistics.chairsWins) {
          await dbq.set(`chairswins_${guildId}`, backupData.statistics.chairsWins);
        }
        if (backupData.statistics.chairsGames) {
          await dbq.set(`chairsgames_${guildId}`, backupData.statistics.chairsGames);
        }
        if (backupData.statistics.groupGamePoints) {
          await dbq.set(`groupgamepoints_${guildId}`, backupData.statistics.groupGamePoints);
        }
      }

    } catch (error) {
      console.error('Error importing backup data:', error);
      throw error;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض إعدادات الخادم من interaction
  // ═══════════════════════════════════════════════════════════════

  async function showServerSettingsFromInteraction(interaction, dbq) {
    try {
      // تأجيل الرد إذا كان من نوع ButtonInteraction
      if (interaction.isButton()) {
        await interaction.deferUpdate();
      }

      const guildId = interaction.guild.id;

      // جلب الإعدادات الحالية
      const individualGamesChannel = await dbq.get(`commandChannel_${guildId}`);
      const groupGamesChannel = await dbq.get(`smchannel_${guildId}`);
      const groupGamesRole = await dbq.get(`managergamess_${guildId}`);
      const individualGamesRole = await dbq.get(`managergamesfr_${guildId}`);

      // الحصول على معلومات القنوات والأدوار
      let individualChannelName = 'غير محدد';
      let groupChannelName = 'غير محدد';
      let groupRoleName = 'غير محدد';
      let individualRoleName = 'غير محدد';

      if (individualGamesChannel) {
        const channel = interaction.guild.channels.cache.get(individualGamesChannel);
        individualChannelName = channel ? channel.name : `ID: ${individualGamesChannel}`;
      }

      if (groupGamesChannel) {
        const channel = interaction.guild.channels.cache.get(groupGamesChannel);
        groupChannelName = channel ? channel.name : `ID: ${groupGamesChannel}`;
      }

      if (groupGamesRole && groupGamesRole.length > 0) {
        const role = interaction.guild.roles.cache.get(groupGamesRole[0]);
        groupRoleName = role ? role.name : `ID: ${groupGamesRole[0]}`;
      }

      if (individualGamesRole && individualGamesRole.length > 0) {
        const role = interaction.guild.roles.cache.get(individualGamesRole[0]);
        individualRoleName = role ? role.name : `ID: ${individualGamesRole[0]}`;
      }

      // إنشاء الرسالة المدمجة
      const embed = new EmbedBuilder()
        .setTitle('⚙️ أعدادات الالعاب')
        .setDescription('**عرض جميع الإعدادات المهمة للخادم**')
        .setColor('#ffffff')
        .setThumbnail(interaction.guild.iconURL() || 'https://i.ibb.co/sdDzS7TL/game.png')
        .addFields(
          {
            name: '🎮 شات الألعاب الفردية',
            value: `**${individualChannelName}**`,
            inline: true
          },
          {
            name: '🎯 شات الألعاب الجماعية',
            value: `**${groupChannelName}**`,
            inline: true
          },
          {
            name: '👑 رول تشغيل الألعاب الجماعية',
            value: `**${groupRoleName}**`,
            inline: true
          },
          {
            name: '⚔️ رول الألعاب الفردية',
            value: `**${individualRoleName}**`,
            inline: true
          },
          {
            name: '🔧 رول المسؤول عن البوت',
            value: '**إعدادات خاصة**\n<@&' + guildId + '>', // يمكن تعديل هذا حسب الحاجة
            inline: true
          }
        )
        .setFooter({
          text: `ovre Store`,
          iconURL: interaction.guild.iconURL() || 'https://cdn.discordapp.com/emojis/1449428903734280337.webp?size=96'
        })
        .setTimestamp();

      // إنشاء قائمة التحكم
      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('category_select')
        .setPlaceholder('اختر فئة الإعدادات للتحكم')
        .addOptions([
          {
            label: '🔧 الإعدادات العامة',
            description: 'إعدادات أساسية للبوت',
            value: 'setting',
          },
          {
            label: '🎯 إعدادات الروليت',
            description: 'التحكم في لعبة الروليت',
            value: 'roulette',
          },
          {
            label: '🕵️ إعدادات المافيا',
            description: 'التحكم في لعبة المافيا',
            value: 'mafia',
          },
          {
            label: '💬 إعدادات برا السالفة',
            description: 'التحكم في لعبة برا السالفة',
            value: 'bra',
          },
          {
            label: '💣 إعدادات البومب',
            description: 'التحكم في لعبة البومب',
            value: 'bomb',
          },
          {
            label: '🫥 إعدادات الهايد',
            description: 'إعدادات لعبة الاختباء',
            value: 'hide',
          },
          {
            label: '🪑 إعدادات الكراسي',
            description: 'إعدادات لعبة الكراسي الموسيقية',
            value: 'chairs',
          },
          {
            label: '💣 إعدادات الفخ',
            description: 'إعدادات لعبة الألغام',
            value: 'trap',
          },
          {
            label: '🛒 إعدادات الخصائص',
            description: 'إدارة متجر الخصائص والقدرات',
            value: 'powers',
          },
          {
            label: '🔄 إعدادات التحويل',
            description: 'التحكم في نظام تحويل النقاط',
            value: 'transfer',
          },
        ]);

      const row = new ActionRowBuilder().addComponents(selectMenu);
      await interaction.editReply({ embeds: [embed], components: [row] });

      const filter = (inter) => inter.customId === 'category_select' && inter.user.id === interaction.user.id;
      const collector = interaction.message.createMessageComponentCollector({ filter, time: 300000 });

      collector.on('collect', async (inter) => {
        await handleCategorySelection(inter, dbq, ms);
      });

      collector.on('end', async () => {
        try {
          await interaction.editReply({ components: [] });
        } catch (error) {
          // تجاهل الأخطاء إذا تم حذف الرسالة
        }
      });

    } catch (error) {
      console.error('خطأ في عرض إعدادات الخادم:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ حدث خطأ أثناء عرض إعدادات الخادم.', ephemeral: true });
        } else {
          await interaction.editReply({ content: '❌ حدث خطأ أثناء عرض إعدادات الخادم.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // دوال مساعدة لإعدادات الألعاب
  // ═══════════════════════════════════════════════════════════════

  async function promptForInput(interaction, dbq, settingKey, settingName, promptText, min, max) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({
          content: `📝 **${settingName}**\n\n${promptText}\n\n**الحد الأدنى:** ${min}\n**الحد الأقصى:** ${max}\n\n*أرسل الرقم في الدردشة خلال 60 ثانية*`,
          embeds: [],
          components: []
        });
      } else {
        await interaction.reply({
          content: `📝 **${settingName}**\n\n${promptText}\n\n**الحد الأدنى:** ${min}\n**الحد الأقصى:** ${max}\n\n*أرسل الرقم في الدردشة خلال 60 ثانية*`,
          ephemeral: true
        });
      }

      const filter = m => m.author.id === interaction.user.id && m.channel.id === interaction.channel.id;
      const collector = interaction.channel.createMessageCollector({ filter, max: 1, time: 60000 });

      collector.on('collect', async message => {
        const value = parseInt(message.content);
        
        if (isNaN(value) || value < min || value > max) {
          await message.reply(`❌ | يجب أن يكون الرقم بين ${min} و ${max}.`);
          return;
        }

        // حفظ الإعداد
        if (settingKey.startsWith('timer')) {
          await dbq.set(`${settingKey}_${interaction.user.id}`, value * 1000);
        } else {
          await dbq.set(`${settingKey}_${interaction.guild.id}`, value);
        }

        await message.reply(`✅ | تم تحديث ${settingName} إلى ${value}.`);
        await message.delete().catch(() => {});
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.followUp({ content: '⏰ | انتهى الوقت المحدد لإدخال القيمة.', ephemeral: true });
        }
      });

    } catch (error) {
      console.error('Error prompting for input:', error);
      await interaction.followUp({ content: '❌ | حدث خطأ أثناء طلب الإدخال.', ephemeral: true });
    }
  }

  async function resetHideSettings(interaction, dbq) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({
          content: '⚠️ **تأكيد إعادة التعيين**\n\nهل أنت متأكد من إعادة تعيين جميع إعدادات لعبة الاختباء؟\n\n*اكتب "تأكيد" للمتابعة أو "إلغاء" للإلغاء*',
          embeds: [],
          components: []
        });
      } else {
        await interaction.reply({
          content: '⚠️ **تأكيد إعادة التعيين**\n\nهل أنت متأكد من إعادة تعيين جميع إعدادات لعبة الاختباء؟\n\n*اكتب "تأكيد" للمتابعة أو "إلغاء" للإلغاء*',
          ephemeral: true
        });
      }

      const filter = m => m.author.id === interaction.user.id && m.channel.id === interaction.channel.id;
      const collector = interaction.channel.createMessageCollector({ filter, max: 1, time: 30000 });

      collector.on('collect', async message => {
        if (message.content.toLowerCase() === 'تأكيد') {
          // إعادة تعيين الإعدادات إلى القيم الافتراضية
          await dbq.set(`hide_maxplayers_${interaction.guild.id}`, 10);
          await dbq.set(`hide_minplayers_${interaction.guild.id}`, 3);
          await dbq.set(`timerhide_${interaction.user.id}`, 30000);
          await dbq.set(`hide_hidetime_${interaction.guild.id}`, 30);
          await dbq.set(`hide_seektime_${interaction.guild.id}`, 60);
          await dbq.set(`hide_maxattempts_${interaction.guild.id}`, 3);
          
          // حذف الصور المخصصة
          const hideImagePath = `./imager/hideimage_${interaction.guild.id}.png`;
          const messageImagePath = `./imager/messageimage_${interaction.guild.id}.png`;
          
          if (fs.existsSync(hideImagePath)) fs.unlinkSync(hideImagePath);
          if (fs.existsSync(messageImagePath)) fs.unlinkSync(messageImagePath);

          await message.reply('✅ | تم إعادة تعيين جميع إعدادات لعبة الاختباء بنجاح.');
        } else {
          await message.reply('❌ | تم إلغاء العملية.');
        }
        await message.delete().catch(() => {});
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.followUp({ content: '⏰ | انتهى الوقت المحدد للتأكيد.', ephemeral: true });
        }
      });

    } catch (error) {
      console.error('Error resetting hide settings:', error);
      await interaction.followUp({ content: '❌ | حدث خطأ أثناء إعادة التعيين.', ephemeral: true });
    }
  }

  async function resetChairsSettings(interaction, dbq) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({
          content: '⚠️ **تأكيد إعادة التعيين**\n\nهل أنت متأكد من إعادة تعيين جميع إعدادات لعبة الكراسي؟\n\n*اكتب "تأكيد" للمتابعة أو "إلغاء" للإلغاء*',
          embeds: [],
          components: []
        });
      } else {
        await interaction.reply({
          content: '⚠️ **تأكيد إعادة التعيين**\n\nهل أنت متأكد من إعادة تعيين جميع إعدادات لعبة الكراسي؟\n\n*اكتب "تأكيد" للمتابعة أو "إلغاء" للإلغاء*',
          ephemeral: true
        });
      }

      const filter = m => m.author.id === interaction.user.id && m.channel.id === interaction.channel.id;
      const collector = interaction.channel.createMessageCollector({ filter, max: 1, time: 30000 });

      collector.on('collect', async message => {
        if (message.content.toLowerCase() === 'تأكيد') {
          // إعادة تعيين الإعدادات إلى القيم الافتراضية
          await dbq.set(`chairs_maxplayers_${interaction.guild.id}`, 20);
          await dbq.set(`chairs_minplayers_${interaction.guild.id}`, 3);
          await dbq.set(`timerchairs_${interaction.user.id}`, 30000);
          await dbq.set(`chairs_roundtime_${interaction.guild.id}`, 10);
          
          // حذف الصور المخصصة
          const chairsImagePath = `./imager/chairsimage_${interaction.guild.id}.png`;
          const messageImagePath = `./imager/messageimage_${interaction.guild.id}.png`;
          
          if (fs.existsSync(chairsImagePath)) fs.unlinkSync(chairsImagePath);
          if (fs.existsSync(messageImagePath)) fs.unlinkSync(messageImagePath);

          await message.reply('✅ | تم إعادة تعيين جميع إعدادات لعبة الكراسي بنجاح.');
        } else {
          await message.reply('❌ | تم إلغاء العملية.');
        }
        await message.delete().catch(() => {});
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.followUp({ content: '⏰ | انتهى الوقت المحدد للتأكيد.', ephemeral: true });
        }
      });

    } catch (error) {
      console.error('Error resetting chairs settings:', error);
      await interaction.followUp({ content: '❌ | حدث خطأ أثناء إعادة التعيين.', ephemeral: true });
    }
  }

  async function resetTrapSettings(interaction, dbq) {
    try {
      // استخدام editReply إذا كان الـ interaction مؤجل، أو reply إذا لم يكن
      const replyMethod = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
      
      if (replyMethod === 'editReply') {
        await interaction.editReply({
          content: '⚠️ **تأكيد إعادة التعيين**\n\nهل أنت متأكد من إعادة تعيين جميع إعدادات لعبة الألغام؟\n\n*اكتب "تأكيد" للمتابعة أو "إلغاء" للإلغاء*',
          embeds: [],
          components: []
        });
      } else {
        await interaction.reply({
          content: '⚠️ **تأكيد إعادة التعيين**\n\nهل أنت متأكد من إعادة تعيين جميع إعدادات لعبة الألغام؟\n\n*اكتب "تأكيد" للمتابعة أو "إلغاء" للإلغاء*',
          ephemeral: true
        });
      }

      const filter = m => m.author.id === interaction.user.id && m.channel.id === interaction.channel.id;
      const collector = interaction.channel.createMessageCollector({ filter, max: 1, time: 30000 });

      collector.on('collect', async message => {
        if (message.content.toLowerCase() === 'تأكيد') {
          // إعادة تعيين الإعدادات إلى القيم الافتراضية
          await dbq.set(`trap_maxplayers_${interaction.guild.id}`, 15);
          await dbq.set(`trap_minplayers_${interaction.guild.id}`, 3);
          await dbq.set(`timertrap_${interaction.user.id}`, 30000);
          await dbq.set(`trap_gametime_${interaction.guild.id}`, 30);
          
          // حذف الصور المخصصة
          const trapImagePath = `./imager/trapimage_${interaction.guild.id}.png`;
          const messageImagePath = `./imager/messageimage_${interaction.guild.id}.png`;
          
          if (fs.existsSync(trapImagePath)) fs.unlinkSync(trapImagePath);
          if (fs.existsSync(messageImagePath)) fs.unlinkSync(messageImagePath);

          await message.reply('✅ | تم إعادة تعيين جميع إعدادات لعبة الألغام بنجاح.');
        } else {
          await message.reply('❌ | تم إلغاء العملية.');
        }
        await message.delete().catch(() => {});
      });

      collector.on('end', (collected) => {
        if (collected.size === 0) {
          interaction.followUp({ content: '⏰ | انتهى الوقت المحدد للتأكيد.', ephemeral: true });
        }
      });

    } catch (error) {
      console.error('Error resetting trap settings:', error);
      await interaction.followUp({ content: '❌ | حدث خطأ أثناء إعادة التعيين.', ephemeral: true });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض إعدادات الروليت
  // ═══════════════════════════════════════════════════════════════

  async function showRouletteSettings(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🎯 إعدادات لعبة الروليت')
      .setThumbnail('https://cdn.discordapp.com/attachments/1301600906135212106/1321643696604581930/filter.png')
      .setColor('#ffffff')
      .setFooter({
        text: 'ovre',
        iconURL: 'https://cdn.discordapp.com/emojis/1449428903734280337.webp?size=96'
      });

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('roulette_select')
      .setPlaceholder('اختر إعداد الروليت')
      .addOptions([
        { label: 'تفعيل/إلغاء زر النيوك', value: 'togglenewk' },
        { label: 'تفعيل/إلغاء زر الإنعاش', value: 'togglerefresh' },
        { label: 'تفعيل/إلغاء زر الطرد العشوائي', value: 'togglekickrandom' },
        { label: 'تحديد عدد لاعبين الروليت', value: 'setplayers' },
        { label: 'تفعيل/إلغاء خاصية أزرار المشاركين', value: 'number' },
        { label: 'تحديد وقت بدء الروليت', value: 'timerruoll' },
        { label: 'تحديد صورة البدء للروليت', value: 'ruolateimage' },
        { label: 'تحديد ألوان الروليت', value: 'setcolor' },
        { label: '🔙 العودة للقائمة الرئيسية', value: 'back' },
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    await interaction.editReply({ embeds: [embed], components: [row] });
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض إعدادات المافيا
  // ═══════════════════════════════════════════════════════════════

  async function showMafiaSettings(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🕵️ إعدادات لعبة المافيا')
      .setColor('#252f3f')
      .setFooter({
        text: 'ovre',
        iconURL: 'https://cdn.discordapp.com/emojis/1449428903734280337.webp?size=96'
      });

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('mafia_select')
      .setPlaceholder('اختر إعداد المافيا')
      .addOptions([
        { label: 'تحديد صورة المتسابقين للمافيا', value: 'setmafiamem' },
        { label: 'تحديد صورة البدء للمافيا', value: 'setimagemaf' },
        { label: 'تحديد وقت بدء للمافيا', value: 'timermafia' },
        { label: 'تحديد عدد لاعبين المافيا', value: 'playersmafia' },
        { label: '🔙 العودة للقائمة الرئيسية', value: 'back' },
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    await interaction.editReply({ embeds: [embed], components: [row] });
  }

  // ═══════════════════════════════════════════════════════════════
  // عرض إعدادات برا السالفة
  // ═══════════════════════════════════════════════════════════════

  async function showBraSettings(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('💬 إعدادات لعبة برا السالفة')
      .setColor('#252f3f')
      .setFooter({
        text: 'ovre',
        iconURL: 'https://cdn.discordapp.com/emojis/1449428903734280337.webp?size=96'
      });

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('bra_select')
      .setPlaceholder('اختر إعداد برا السالفة')
      .addOptions([
        { label: 'تحديد صورة البدء لبرا السالفة', value: 'setimagebra' },
        { label: 'تحديد عدد لاعبين لعبة برا السالفة', value: 'addbra' },
        { label: 'تحديد وقت بدء للعبة برا السالفة', value: 'timerbta' },
        { label: 'تحديد صورة الإعلان', value: 'setvs' },
        { label: 'تحديد صورة السؤال', value: 'setquestion' },
        { label: 'تحديد صورة الجواب', value: 'setanswer' },
        { label: '🔙 العودة للقائمة الرئيسية', value: 'back' },
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    await interaction.editReply({ embeds: [embed], components: [row] });
  }

  // ═══════════════════════════════════════════════════════════════
  // معالجات الإعدادات المختلفة
  // ═══════════════════════════════════════════════════════════════

  async function handleRouletteSettings(interaction, dbq, ms) {
    const guildId = interaction.guild.id;
    const selectedValue = interaction.values[0];

    switch (selectedValue) {
      case 'togglenewk':
        let newk_enabled = await dbq.get(`newk_enabled_${guildId}`);
        newk_enabled = !newk_enabled;
        await dbq.set(`newk_enabled_${guildId}`, newk_enabled);
        await interaction.reply(`✅ تم ${newk_enabled ? 'تفعيل' : 'إلغاء'} زر "النيوك" بنجاح.`);
        break;

      case 'togglerefresh':
        let refresh_enabled = await dbq.get(`refresh_enabled_${guildId}`);
        refresh_enabled = !refresh_enabled;
        await dbq.set(`refresh_enabled_${guildId}`, refresh_enabled);
        await interaction.reply(`✅ تم ${refresh_enabled ? 'تفعيل' : 'إلغاء'} زر "الإنعاش" بنجاح.`);
        break;

      case 'togglekickrandom':
        let kick_random = await dbq.get(`kick_random_${guildId}`);
        kick_random = !kick_random;
        await dbq.set(`kick_random_${guildId}`, kick_random);
        await interaction.reply(`✅ تم ${kick_random ? 'تفعيل' : 'إلغاء'} زر "الطرد العشوائي" بنجاح.`);
        break;

      case 'setplayers':
        await interaction.reply({ content: '🔢 من فضلك، اكتب عدد الأشخاص الذين يمكنهم اللعب:', ephemeral: true });
        const filterPlayers = m => m.author.id === interaction.user.id;
        const collectedPlayers = await interaction.channel.awaitMessages({ filter: filterPlayers, max: 1, time: 30000 });

        if (collectedPlayers.size > 0) {
          const playersCount = parseInt(collectedPlayers.first().content);
          await collectedPlayers.first().delete();
          if (!isNaN(playersCount) && playersCount > 0 && playersCount <= 50) {
            await dbq.set(`playersCount_${guildId}`, playersCount);
            await interaction.followUp({ content: `✅ تم تعيين عدد اللاعبين إلى **${playersCount}** بنجاح.`, ephemeral: true });
          } else {
            await interaction.followUp({ content: '❌ يرجى إدخال رقم صحيح بين 1-50.', ephemeral: true });
          }
        } else {
          await interaction.followUp({ content: '⏰ انتهى الوقت المحدد للإدخال.', ephemeral: true });
        }
        break;

      case 'number':
        const currentState = await dbq.get(`numberSetting_${guildId}`) || false;
        const newState = !currentState;
        await dbq.set(`numberSetting_${guildId}`, newState);
        await interaction.reply({ content: `✅ تم ${newState ? "تفعيل" : "إلغاء تفعيل"} خاصية أزرار الأرقام بنجاح.`, ephemeral: true });
        break;

      case 'timerruoll':
        await interaction.reply({ content: '⏰ من فضلك، اكتب الوقت (مثال: 1h أو 30m أو 45s):', ephemeral: true });
        const filter = m => m.author.id === interaction.user.id;
        const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 30000 });

        if (collected.size > 0) {
          const timeString = collected.first().content.trim();
          await collected.first().delete();
          const durationInMillis = ms(timeString);

          if (!durationInMillis) {
            await interaction.followUp({ content: '❌ يرجى تحديد وقت صحيح، مثال: `1h` أو `30m` أو `45s`.', ephemeral: true });
          } else {
            await dbq.set(`timerroulette_${interaction.user.id}`, durationInMillis);
            const durationInHours = Math.floor(durationInMillis / (1000 * 60 * 60));
            const durationInMinutes = Math.floor((durationInMillis % (1000 * 60 * 60)) / (1000 * 60));
            const durationInSeconds = Math.floor((durationInMillis % (1000 * 60)) / 1000);
            
            await interaction.followUp({ 
              content: `✅ تم تحديد وقت انتظار الروليت: **${durationInHours}ساعة ${durationInMinutes}دقيقة ${durationInSeconds}ثانية**`, 
              ephemeral: true 
            });
          }
        } else {
          await interaction.followUp({ content: '⏰ انتهى الوقت المحدد للإدخال.', ephemeral: true });
        }
        break;

      case 'ruolateimage':
        await handleImageUpload(interaction, dbq, 'ruolateimage', 'صورة بداية الروليت');
        break;

      case 'setcolor':
        await interaction.reply({ content: '🎨 من فضلك، اكتب اللون الأول للروليت (hex code مثل #FF0000):', ephemeral: true });
        const filterBg = m => m.author.id === interaction.user.id;
        const collectedBg = await interaction.channel.awaitMessages({ filter: filterBg, max: 1, time: 30000 });

        if (collectedBg.size > 0) {
          const backgroundColor = collectedBg.first().content.trim();
          await collectedBg.first().delete();
          
          await interaction.followUp({ content: '🎨 من فضلك، اكتب اللون الثاني للروليت:', ephemeral: true });
          const filterText = m => m.author.id === interaction.user.id;
          const collectedText = await interaction.channel.awaitMessages({ filter: filterText, max: 1, time: 30000 });

          if (collectedText.size > 0) {
            const textColor = collectedText.first().content.trim();
            await collectedText.first().delete();
            
            await dbq.set(`backgroundColor_${guildId}`, backgroundColor);
            await dbq.set(`textColor_${guildId}`, textColor);
            await interaction.followUp({ 
              content: `✅ تم تحديد ألوان الروليت:\n🎨 اللون الأول: \`${backgroundColor}\`\n🎨 اللون الثاني: \`${textColor}\``, 
              ephemeral: true 
            });
          }
        }
        break;

      case 'back':
        await showMainMenu(interaction);
        break;
    }
  }

  async function handleMafiaSettings(interaction, dbq, ms) {
    const guildId = interaction.guild.id;
    const selectedValue = interaction.values[0];

    switch (selectedValue) {
      case 'setmafiamem':
        await handleImageUpload(interaction, dbq, 'setmafiamem', 'صورة المتسابقين للمافيا');
        break;

      case 'setimagemaf':
        await handleImageUpload(interaction, dbq, 'setimagemaf', 'صورة بداية المافيا');
        break;

      case 'timermafia':
        await handleTimeInput(interaction, dbq, 'timeermafia', 'وقت انتظار المافيا');
        break;

      case 'playersmafia':
        await handlePlayersInput(interaction, dbq, 'playersmafia', 'عدد لاعبين المافيا');
        break;

      case 'back':
        await showMainMenu(interaction);
        break;
    }
  }

  async function handleBraSettings(interaction, dbq, ms) {
    const guildId = interaction.guild.id;
    const selectedValue = interaction.values[0];

    switch (selectedValue) {
      case 'setimagebra':
        await handleImageUpload(interaction, dbq, 'setimagebra', 'صورة بداية برا السالفة');
        break;

      case 'addbra':
        await handlePlayersInput(interaction, dbq, 'addbra', 'عدد لاعبين برا السالفة');
        break;

      case 'timerbta':
        await handleTimeInput(interaction, dbq, 'timerbta', 'وقت انتظار برا السالفة');
        break;

      case 'setvs':
        await handleImageUpload(interaction, dbq, 'setvs', 'صورة الإعلان');
        break;

      case 'setquestion':
        await handleImageUpload(interaction, dbq, 'setquestion', 'صورة السؤال');
        break;

      case 'setanswer':
        await handleImageUpload(interaction, dbq, 'setanswer', 'صورة الجواب');
        break;

      case 'back':
        await showMainMenu(interaction);
        break;
    }
  }

  async function handleGeneralSettings(interaction, dbq) {
    const guildId = interaction.guild.id;
    const selectedValue = interaction.values[0];

    switch (selectedValue) {
      case 'togglehere':
        const roleEnabled = await dbq.get(`hereRoleEnabled_${guildId}`) || false;
        const newRoleState = !roleEnabled;
        await dbq.set(`hereRoleEnabled_${guildId}`, newRoleState);
        await interaction.reply({ 
          content: `✅ تم ${newRoleState ? 'تفعيل' : 'إلغاء'} منشن @here مع رسائل الألعاب الجماعية.`, 
          ephemeral: true 
        });
        break;

      case 'sichannel':
        await handleChannelInput(interaction, dbq, 'commandChannel', 'شات الألعاب الفردية');
        break;

      case 'smchannel':
        await handleChannelInput(interaction, dbq, 'smchannel', 'شات الألعاب الجماعية');
        break;

      case 'smgamesmu':
        await handleRoleInput(interaction, dbq, 'managergamess', 'مدير الألعاب الجماعية');
        break;

      case 'smrofr':
        await handleRoleInput(interaction, dbq, 'managergamesfr', 'مدير الألعاب الفردية');
        break;

      case 'sbwinner':
        await handleImageUpload(interaction, dbq, 'messageimage', 'صورة الفوز');
        break;

      case 'sbgrouns':
        await handleImageUpload(interaction, dbq, 'sbgrouns', 'خلفية الألعاب الفردية');
        break;

      case 'sbimagecf':
        await handleImageUpload(interaction, dbq, 'sbimagecf', 'خلفية الأعلام والشركات');
        break;

      case 'back':
        await showMainMenu(interaction);
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // دوال مساعدة للإدخال
  // ═══════════════════════════════════════════════════════════════

  async function handleImageUpload(interaction, dbq, key, description) {
    await interaction.reply({ 
      content: `🖼️ من فضلك، ارفع صورة ${description} أو اكتب رابط الصورة:`, 
      ephemeral: true 
    });
    
    const filter = m => m.author.id === interaction.user.id;
    const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 60000 });

    if (collected.size > 0) {
      const message = collected.first();
      let imageUrl = null;

      if (message.attachments.size > 0) {
        imageUrl = message.attachments.first().url;
      } else if (message.content.trim().startsWith('http')) {
        imageUrl = message.content.trim();
      }

      if (imageUrl) {
        try {
          await message.delete();

          const imageName = `${key}_${interaction.guild.id}.png`;
          const imagePath = path.join(__dirname, '../imager', imageName);

          const fetch = await import('node-fetch');
          const response = await fetch.default(imageUrl, { redirect: 'follow' });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }

          const contentType = response.headers.get('content-type') || '';
          const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
          const isAllowedImage = allowedTypes.some(type => contentType.includes(type));

          if (!isAllowedImage) {
            throw new Error(`Unsupported media type: ${contentType || 'unknown'}`);
          }

          const buffer = Buffer.from(await response.arrayBuffer());
          const { default: sharp } = await import('sharp');
          const convertedBuffer = await sharp(buffer)
            .png({ compressionLevel: 9, quality: 100 })
            .toBuffer();

          if (!convertedBuffer || convertedBuffer.length < 100) {
            throw new Error('Image buffer is invalid or too small.');
          }

          fs.writeFileSync(imagePath, convertedBuffer);
          await dbq.set(`${key}_${interaction.guild.id}`, imagePath);

          await interaction.followUp({ 
            content: `✅ تم حفظ ${description} بنجاح!`, 
            ephemeral: true 
          });
        } catch (error) {
          console.error('خطأ في حفظ الصورة:', error);
          await interaction.followUp({ 
            content: '❌ حدث خطأ أثناء حفظ الصورة. تأكد من أن الملف صورة حقيقية (PNG/JPG/WebP/GIF) وصالح.', 
            ephemeral: true 
          });
        }
      } else {
        await message.delete();
        await interaction.followUp({ 
          content: '❌ يرجى رفع صورة أو إدخال رابط صحيح.', 
          ephemeral: true 
        });
      }
    } else {
      await interaction.followUp({ 
        content: '⏰ انتهى الوقت المحدد للإدخال.', 
        ephemeral: true 
      });
    }
  }

  async function handleTimeInput(interaction, dbq, key, description) {
    await interaction.reply({ 
      content: `⏰ من فضلك، اكتب ${description} (مثال: 1h أو 30m أو 45s):`, 
      ephemeral: true 
    });
    
    const filter = m => m.author.id === interaction.user.id;
    const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 30000 });

    if (collected.size > 0) {
      const timeString = collected.first().content.trim();
      await collected.first().delete();
      
      const durationInMillis = ms(timeString);

      if (!durationInMillis) {
        await interaction.followUp({ 
          content: '❌ يرجى تحديد وقت صحيح، مثال: `1h` أو `30m` أو `45s`.', 
          ephemeral: true 
        });
      } else {
        await dbq.set(`${key}_${interaction.user.id}`, durationInMillis);
        
        const hours = Math.floor(durationInMillis / (1000 * 60 * 60));
        const minutes = Math.floor((durationInMillis % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((durationInMillis % (1000 * 60)) / 1000);
        
        await interaction.followUp({ 
          content: `✅ تم تحديد ${description}: **${hours}ساعة ${minutes}دقيقة ${seconds}ثانية**`, 
          ephemeral: true 
        });
      }
    } else {
      await interaction.followUp({ 
        content: '⏰ انتهى الوقت المحدد للإدخال.', 
        ephemeral: true 
      });
    }
  }

  async function handlePlayersInput(interaction, dbq, key, description) {
    await interaction.reply({ 
      content: `🔢 من فضلك، اكتب ${description}:`, 
      ephemeral: true 
    });
    
    const filter = m => m.author.id === interaction.user.id;
    const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 30000 });

    if (collected.size > 0) {
      const playersCount = parseInt(collected.first().content);
      await collected.first().delete();
      
      if (!isNaN(playersCount) && playersCount > 0 && playersCount <= 50) {
        await dbq.set(`${key}_${interaction.guild.id}`, playersCount);
        await interaction.followUp({ 
          content: `✅ تم تعيين ${description} إلى **${playersCount}** بنجاح.`, 
          ephemeral: true 
        });
      } else {
        await interaction.followUp({ 
          content: '❌ يرجى إدخال رقم صحيح بين 1-50.', 
          ephemeral: true 
        });
      }
    } else {
      await interaction.followUp({ 
        content: '⏰ انتهى الوقت المحدد للإدخال.', 
        ephemeral: true 
      });
    }
  }

  async function handleChannelInput(interaction, dbq, key, description) {
    await interaction.reply({ 
      content: `📺 من فضلك، اكتب ID القناة أو اعمل منشن للقناة لـ${description}:`, 
      ephemeral: true 
    });
    
    const filter = m => m.author.id === interaction.user.id;
    const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 30000 });

    if (collected.size > 0) {
      const message = collected.first();
      await message.delete();
      
      let channelId = message.content.trim();
      
      // استخراج ID من المنشن
      if (channelId.startsWith('<#') && channelId.endsWith('>')) {
        channelId = channelId.slice(2, -1);
      }
      
      const channel = interaction.guild.channels.cache.get(channelId);
      
      if (channel) {
        await dbq.set(`${key}_${interaction.guild.id}`, channel.id);
        await interaction.followUp({ 
          content: `✅ تم تحديد ${description} كـ ${channel}.`, 
          ephemeral: true 
        });
      } else {
        await interaction.followUp({ 
          content: '❌ لم يتم العثور على القناة. تأكد من صحة ID أو المنشن.', 
          ephemeral: true 
        });
      }
    } else {
      await interaction.followUp({ 
        content: '⏰ انتهى الوقت المحدد للإدخال.', 
        ephemeral: true 
      });
    }
  }

  async function handleRoleInput(interaction, dbq, key, description) {
    await interaction.reply({ 
      content: `👥 من فضلك، اعمل منشن للرتبة المراد تعيينها كـ${description}:`, 
      ephemeral: true 
    });
    
    const filter = m => m.author.id === interaction.user.id;
    const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 30000 });

    if (collected.size > 0) {
      const role = collected.first().mentions.roles.first();
      await collected.first().delete();
      
      if (role) {
        await dbq.set(`${key}_${interaction.guild.id}`, [role.id]);
        await interaction.followUp({ 
          content: `✅ تم تعيين ${role} كـ${description}.`, 
          ephemeral: true 
        });
      } else {
        await interaction.followUp({ 
          content: '❌ لم يتم العثور على الرتبة. تأكد من عمل منشن صحيح للرتبة.', 
          ephemeral: true 
        });
      }
    } else {
      await interaction.followUp({ 
        content: '⏰ انتهى الوقت المحدد للإدخال.', 
        ephemeral: true 
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // دالة عرض إعدادات الخادم الحالية
  // ═══════════════════════════════════════════════════════════════

  async function showServerSettings(message, dbq) {
    try {
      const guildId = message.guild.id;
      
      // جلب الإعدادات الحالية
      const individualGamesChannel = await dbq.get(`commandChannel_${guildId}`);
      const groupGamesChannel = await dbq.get(`smchannel_${guildId}`);
      const groupGamesRole = await dbq.get(`managergamess_${guildId}`);
      const individualGamesRole = await dbq.get(`managergamesfr_${guildId}`);

      // الحصول على معلومات القنوات والأدوار
      let individualChannelName = 'غير محدد';
      let groupChannelName = 'غير محدد';
      let groupRoleName = 'غير محدد';
      let individualRoleName = 'غير محدد';
      let individualChannelMention = 'غير محدد';
      let groupChannelMention = 'غير محدد';
      let groupRoleMention = 'غير محدد';
      let individualRoleMention = 'غير محدد';

      if (individualGamesChannel) {
        const channel = message.guild.channels.cache.get(individualGamesChannel);
        individualChannelName = channel ? channel.name : `ID: ${individualGamesChannel}`;
        individualChannelMention = channel ? `<#${individualGamesChannel}>` : `ID: ${individualGamesChannel}`;
      }

      if (groupGamesChannel) {
        const channel = message.guild.channels.cache.get(groupGamesChannel);
        groupChannelName = channel ? channel.name : `ID: ${groupGamesChannel}`;
        groupChannelMention = channel ? `<#${groupGamesChannel}>` : `ID: ${groupGamesChannel}`;
      }

      if (groupGamesRole && groupGamesRole.length > 0) {
        const role = message.guild.roles.cache.get(groupGamesRole[0]);
        groupRoleName = role ? role.name : `ID: ${groupGamesRole[0]}`;
        groupRoleMention = role ? `<@&${groupGamesRole[0]}>` : `ID: ${groupGamesRole[0]}`;
      }

      if (individualGamesRole && individualGamesRole.length > 0) {
        const role = message.guild.roles.cache.get(individualGamesRole[0]);
        individualRoleName = role ? role.name : `ID: ${individualGamesRole[0]}`;
        individualRoleMention = role ? `<@&${individualGamesRole[0]}>` : `ID: ${individualGamesRole[0]}`;
      }

      // إنشاء الرسالة المدمجة
      const embed = new EmbedBuilder()
        .setTitle('⚙️ أعدادات الالعاب  ')
        .setDescription('**عرض جميع الإعدادات المهمة للخادم**')
        .setColor('#ffffff')
        .setThumbnail('https://i.ibb.co/sdDzS7TL/game.png')
        .addFields(
          {
            name: '🎮 شات الألعاب الفردية',
            value: `**${individualChannelName}**\n${individualChannelMention}`,
            inline: true
          },
          {
            name: '🎯 شات الألعاب الجماعية',
            value: `**${groupChannelName}**\n${groupChannelMention}`,
            inline: true
          },
          {
            name: '👑 رول تشغيل الألعاب الجماعية',
            value: `**${groupRoleName}**\n${groupRoleMention}`,
            inline: true
          },
          {
            name: '⚔️ رول الألعاب الفردية',
            value: `**${individualRoleName}**\n${individualRoleMention}`,
            inline: true
          },
          {
            name: '🔧 رول المسؤول عن البوت',
            value: '**إعدادات خاصة**\n<@&' + guildId + '>', // يمكن تعديل هذا حسب الحاجة
            inline: true
          }
        )
        .setFooter({
          text: `ovre Store`,
          iconURL: message.guild.iconURL() || 'https://cdn.discordapp.com/emojis/1449428903734280337.webp?size=96'
        })
        .setTimestamp();

      // إنشاء قائمة التحكم
      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('category_select')
        .setPlaceholder('اختر فئة الإعدادات للتحكم')
        .addOptions([
          {
            label: '🔧 الإعدادات العامة',
            description: 'إعدادات أساسية للبوت',
            value: 'setting',
          },
          {
            label: '🎯 إعدادات الروليت',
            description: 'التحكم في لعبة الروليت',
            value: 'roulette',
          },
          {
            label: '🕵️ إعدادات المافيا',
            description: 'التحكم في لعبة المافيا',
            value: 'mafia',
          },
          {
            label: '💬 إعدادات برا السالفة',
            description: 'التحكم في لعبة برا السالفة',
            value: 'bra',
          },
          {
            label: '💣 إعدادات البومب',
            description: 'التحكم في لعبة البومب',
            value: 'bomb',
          },
          {
            label: '🫥 إعدادات الهايد',
            description: 'إعدادات لعبة الاختباء',
            value: 'hide',
          },
          {
            label: '🪑 إعدادات الكراسي',
            description: 'إعدادات لعبة الكراسي الموسيقية',
            value: 'chairs',
          },
          {
            label: '💣 إعدادات الفخ',
            description: 'إعدادات لعبة الألغام',
            value: 'trap',
          },
          {
            label: '🛒 إعدادات الخصائص',
            description: 'إدارة متجر الخصائص والقدرات',
            value: 'powers',
          },
          {
            label: '🔄 إعدادات التحويل',
            description: 'التحكم في نظام تحويل النقاط',
            value: 'transfer',
          },
        ]);

      const row = new ActionRowBuilder().addComponents(selectMenu);
      const sentMessage = await message.reply({ embeds: [embed], components: [row] });

      const filter = (interaction) => interaction.customId === 'category_select' && interaction.user.id === message.author.id;
      const collector = sentMessage.createMessageComponentCollector({ filter, time: 300000 });

      collector.on('collect', async (interaction) => {
        await handleCategorySelection(interaction, dbq, ms);
      });

      collector.on('end', () => {
        sentMessage.edit({ components: [] }).catch(() => {});
      });

    } catch (error) {
      console.error('خطأ في عرض إعدادات الخادم:', error);
      await message.reply('❌ حدث خطأ أثناء عرض إعدادات الخادم.');
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // إعدادات لعبة الهايد (الاختباء)
  // ═══════════════════════════════════════════════════════════════

  async function showHideSettings(interaction, dbq) {
    try {
      const maxPlayers = await dbq.get(`hide_maxplayers_${interaction.guild.id}`) || 10;
      const minPlayers = await dbq.get(`hide_minplayers_${interaction.guild.id}`) || 3;
      const joinTime = (await dbq.get(`timerhide_${interaction.user.id}`) || 30000) / 1000;
      const hideTime = await dbq.get(`hide_hidetime_${interaction.guild.id}`) || 30;
      const seekTime = await dbq.get(`hide_seektime_${interaction.guild.id}`) || 60;
      const maxAttempts = await dbq.get(`hide_maxattempts_${interaction.guild.id}`) || 3;
      
      const hideImageExists = fs.existsSync(`./imager/hideimage_${interaction.guild.id}.png`);
      const messageImageExists = fs.existsSync(`./imager/messageimage_${interaction.guild.id}.png`);

      const embed = new EmbedBuilder()
        .setTitle("🫥 إعدادات لعبة الاختباء")
        .setColor("#FFFFFF")
        .addFields([
          { name: "👥 الحد الأقصى للاعبين", value: `${maxPlayers} لاعب`, inline: true },
          { name: "👤 الحد الأدنى للاعبين", value: `${minPlayers} لاعب`, inline: true },
          { name: "⏰ وقت الانضمام", value: `${joinTime} ثانية`, inline: true },
          { name: "🫥 وقت الاختباء", value: `${hideTime} ثانية`, inline: true },
          { name: "🔍 وقت البحث", value: `${seekTime} ثانية`, inline: true },
          { name: "🎯 محاولات الباحث", value: `${maxAttempts} محاولة`, inline: true },
          { name: "🖼️ صورة البداية", value: hideImageExists ? "✅ محملة" : "❌ افتراضية", inline: true },
          { name: "🏆 صورة الفوز", value: messageImageExists ? "✅ محملة" : "❌ افتراضية", inline: true }
        ])
        .setFooter({ text: "اختر الإعداد الذي تريد تعديله" });

      const rows = [
        new ActionRowBuilder().addComponents(
          createButton("SECONDARY", "edit_hide_maxplayers", "تغيير الحد الأقصى", "👥"),
          createButton("SECONDARY", "edit_hide_minplayers", "تغيير الحد الأدنى", "👤"),
          createButton("SECONDARY", "edit_hide_jointime", "تغيير وقت الانضمام", "⏰")
        ),
        new ActionRowBuilder().addComponents(
          createButton("SECONDARY", "edit_hide_hidetime", "تغيير وقت الاختباء", "🫥"),
          createButton("SECONDARY", "edit_hide_seektime", "تغيير وقت البحث", "🔍"),
          createButton("SECONDARY", "edit_hide_attempts", "تغيير عدد المحاولات", "🎯")
        ),
        new ActionRowBuilder().addComponents(
          createButton("SECONDARY", "edit_hide_startimage", "تغيير صورة البداية", "🖼️"),
          createButton("SECONDARY", "edit_hide_winimage", "تغيير صورة الفوز", "🏆")
        ),
        new ActionRowBuilder().addComponents(
          createButton("SUCCESS", "reset_hide_settings", "إعادة تعيين", "🔄"),
          createButton("DANGER", "back_to_main", "العودة للقائمة الرئيسية", "⬅️")
        )
      ];

      await interaction.editReply({ embeds: [embed], components: rows });

      const filter = i => i.user.id === interaction.user.id;
      const collector = interaction.message.createMessageComponentCollector({ filter, time: 300000 });

      collector.on('collect', async inter => {
        await handleHideSettingAction(inter, dbq);
      });

    } catch (error) {
      console.error('Error showing hide settings:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ | حدث خطأ أثناء عرض إعدادات الاختباء.', ephemeral: true });
        } else {
          await interaction.reply({ content: '❌ | حدث خطأ أثناء عرض إعدادات الاختباء.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // إعدادات لعبة الكراسي
  // ═══════════════════════════════════════════════════════════════

  async function showChairsSettings(interaction, dbq) {
    try {
      const maxPlayers = await dbq.get(`chairs_maxplayers_${interaction.guild.id}`) || 20;
      const minPlayers = await dbq.get(`chairs_minplayers_${interaction.guild.id}`) || 3;
      const joinTime = (await dbq.get(`timerchairs_${interaction.user.id}`) || 30000) / 1000;
      const roundTime = await dbq.get(`chairs_roundtime_${interaction.guild.id}`) || 10;
      
      const chairsImageExists = fs.existsSync(`./imager/chairsimage_${interaction.guild.id}.png`);
      const messageImageExists = fs.existsSync(`./imager/messageimage_${interaction.guild.id}.png`);

      const embed = new EmbedBuilder()
        .setTitle("🪑 إعدادات لعبة الكراسي الموسيقية")
        .setColor("#CD7F32")
        .addFields([
          { name: "👥 الحد الأقصى للاعبين", value: `${maxPlayers} لاعب`, inline: true },
          { name: "👤 الحد الأدنى للاعبين", value: `${minPlayers} لاعب`, inline: true },
          { name: "⏰ وقت الانضمام", value: `${joinTime} ثانية`, inline: true },
          { name: "🎵 وقت الجولة", value: `${roundTime} ثانية`, inline: true },
          { name: "🖼️ صورة البداية", value: chairsImageExists ? "✅ محملة" : "❌ افتراضية", inline: true },
          { name: "🏆 صورة الفوز", value: messageImageExists ? "✅ محملة" : "❌ افتراضية", inline: true }
        ])
        .setFooter({ text: "اختر الإعداد الذي تريد تعديله" });

      const rows = [
        new ActionRowBuilder().addComponents(
          createButton("SECONDARY", "edit_chairs_maxplayers", "تغيير الحد الأقصى", "👥"),
          createButton("SECONDARY", "edit_chairs_minplayers", "تغيير الحد الأدنى", "👤"),
          createButton("SECONDARY", "edit_chairs_jointime", "تغيير وقت الانضمام", "⏰")
        ),
        new ActionRowBuilder().addComponents(
          createButton("SECONDARY", "edit_chairs_roundtime", "تغيير وقت الجولة", "🎵"),
          createButton("SECONDARY", "edit_chairs_startimage", "تغيير صورة البداية", "🖼️"),
          createButton("SECONDARY", "edit_chairs_winimage", "تغيير صورة الفوز", "🏆")
        ),
        new ActionRowBuilder().addComponents(
          createButton("SUCCESS", "reset_chairs_settings", "إعادة تعيين", "🔄"),
          createButton("DANGER", "back_to_main", "العودة للقائمة الرئيسية", "⬅️")
        )
      ];

      await interaction.editReply({ embeds: [embed], components: rows });

      const filter = i => i.user.id === interaction.user.id;
      const collector = interaction.message.createMessageComponentCollector({ filter, time: 300000 });

      collector.on('collect', async inter => {
        await handleChairsSettingAction(inter, dbq);
      });

    } catch (error) {
      console.error('Error showing chairs settings:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ | حدث خطأ أثناء عرض إعدادات الكراسي.', ephemeral: true });
        } else {
          await interaction.reply({ content: '❌ | حدث خطأ أثناء عرض إعدادات الكراسي.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // إعدادات لعبة الفخ (الألغام)
  // ═══════════════════════════════════════════════════════════════

  async function showTrapSettings(interaction, dbq) {
    try {
      const maxPlayers = await dbq.get(`trap_maxplayers_${interaction.guild.id}`) || 15;
      const minPlayers = await dbq.get(`trap_minplayers_${interaction.guild.id}`) || 3;
      const joinTime = (await dbq.get(`timertrap_${interaction.user.id}`) || 30000) / 1000;
      const gameTime = await dbq.get(`trap_gametime_${interaction.guild.id}`) || 30;
      
      const trapImageExists = fs.existsSync(`./imager/trapimage_${interaction.guild.id}.png`);
      const messageImageExists = fs.existsSync(`./imager/messageimage_${interaction.guild.id}.png`);

      const embed = new EmbedBuilder()
        .setTitle("💣 إعدادات لعبة الألغام")
        .setColor("#FFFFFF")
        .addFields([
          { name: "👥 الحد الأقصى للاعبين", value: `${maxPlayers} لاعب`, inline: true },
          { name: "👤 الحد الأدنى للاعبين", value: `${minPlayers} لاعب`, inline: true },
          { name: "⏰ وقت الانضمام", value: `${joinTime} ثانية`, inline: true },
          { name: "🎯 وقت دور اللاعب", value: `${gameTime} ثانية`, inline: true },
          { name: "🖼️ صورة البداية", value: trapImageExists ? "✅ محملة" : "❌ افتراضية", inline: true },
          { name: "🏆 صورة الفوز", value: messageImageExists ? "✅ محملة" : "❌ افتراضية", inline: true }
        ])
        .setFooter({ text: "اختر الإعداد الذي تريد تعديله" });

      const rows = [
        new ActionRowBuilder().addComponents(
          createButton("SECONDARY", "edit_trap_maxplayers", "تغيير الحد الأقصى", "👥"),
          createButton("SECONDARY", "edit_trap_minplayers", "تغيير الحد الأدنى", "👤"),
          createButton("SECONDARY", "edit_trap_jointime", "تغيير وقت الانضمام", "⏰")
        ),
        new ActionRowBuilder().addComponents(
          createButton("SECONDARY", "edit_trap_gametime", "تغيير وقت الدور", "🎯"),
          createButton("SECONDARY", "edit_trap_startimage", "تغيير صورة البداية", "🖼️"),
          createButton("SECONDARY", "edit_trap_winimage", "تغيير صورة الفوز", "🏆")
        ),
        new ActionRowBuilder().addComponents(
          createButton("SUCCESS", "reset_trap_settings", "إعادة تعيين", "🔄"),
          createButton("DANGER", "back_to_main", "العودة للقائمة الرئيسية", "⬅️")
        )
      ];

      await interaction.editReply({ embeds: [embed], components: rows });

      const filter = i => i.user.id === interaction.user.id;
      const collector = interaction.message.createMessageComponentCollector({ filter, time: 300000 });

      collector.on('collect', async inter => {
        await handleTrapSettingAction(inter, dbq);
      });

    } catch (error) {
      console.error('Error showing trap settings:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ | حدث خطأ أثناء عرض إعدادات الألغام.', ephemeral: true });
        } else {
          await interaction.reply({ content: '❌ | حدث خطأ أثناء عرض إعدادات الألغام.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // دوال مساعدة لإنشاء الأزرار
  // ═══════════════════════════════════════════════════════════════

  function createButton(style, customId, label, emoji, disabled = false) {
    const styles = {
      PRIMARY: ButtonStyle.Primary,
      SECONDARY: ButtonStyle.Secondary,
      SUCCESS: ButtonStyle.Success,
      DANGER: ButtonStyle.Danger
    };
    
    const btn = new ButtonBuilder()
      .setStyle(styles[style])
      .setCustomId(customId)
      .setLabel(label)
      .setDisabled(disabled);
    
    if (emoji) btn.setEmoji(emoji);
    return btn;
  }

  // ═══════════════════════════════════════════════════════════════
  // معالجات الألعاب (سيتم إضافة المزيد لاحقاً)
  // ═══════════════════════════════════════════════════════════════

  async function handleHideSettingAction(interaction, dbq) {
    try {
      // تأجيل الرد للتفاعلات الجديدة
      if (interaction.isButton() && !interaction.deferred && !interaction.replied) {
        await interaction.deferUpdate();
      }

      switch (interaction.customId) {
        case 'edit_hide_maxplayers':
          await promptForInput(interaction, dbq, 'hide_maxplayers', 'الحد الأقصى للاعبين', 'أدخل الحد الأقصى للاعبين (4-20):', 4, 20);
          break;
        case 'edit_hide_minplayers':
          await promptForInput(interaction, dbq, 'hide_minplayers', 'الحد الأدنى للاعبين', 'أدخل الحد الأدنى للاعبين (3-8):', 3, 8);
          break;
        case 'edit_hide_jointime':
          await promptForInput(interaction, dbq, 'timerhide', 'وقت الانضمام', 'أدخل وقت الانضمام بالثواني (10-300):', 10, 300);
          break;
        case 'edit_hide_hidetime':
          await promptForInput(interaction, dbq, 'hide_hidetime', 'وقت الاختباء', 'أدخل وقت الاختباء بالثواني (15-60):', 15, 60);
          break;
        case 'edit_hide_seektime':
          await promptForInput(interaction, dbq, 'hide_seektime', 'وقت البحث', 'أدخل وقت البحث بالثواني (30-120):', 30, 120);
          break;
        case 'edit_hide_attempts':
          await promptForInput(interaction, dbq, 'hide_maxattempts', 'عدد محاولات الباحث', 'أدخل عدد محاولات الباحث (2-5):', 2, 5);
          break;
        case 'edit_hide_startimage':
          await promptForImage(interaction, dbq, 'hideimage', 'صورة بداية الاختباء');
          break;
        case 'edit_hide_winimage':
          await promptForImage(interaction, dbq, 'messageimage', 'صورة فوز الاختباء');
          break;
        case 'reset_hide_settings':
          await resetHideSettings(interaction, dbq);
          break;
        case 'back_to_main':
          await showServerSettingsFromInteraction(interaction, dbq);
          break;
      }
    } catch (error) {
      console.error('Error handling hide setting action:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ | حدث خطأ أثناء معالجة الإعداد.', ephemeral: true });
        } else {
          await interaction.reply({ content: '❌ | حدث خطأ أثناء معالجة الإعداد.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }

  async function handleChairsSettingAction(interaction, dbq) {
    try {
      // تأجيل الرد للتفاعلات الجديدة
      if (interaction.isButton() && !interaction.deferred && !interaction.replied) {
        await interaction.deferUpdate();
      }

      switch (interaction.customId) {
        case 'edit_chairs_maxplayers':
          await promptForInput(interaction, dbq, 'chairs_maxplayers', 'الحد الأقصى للاعبين', 'أدخل الحد الأقصى للاعبين (5-30):', 5, 30);
          break;
        case 'edit_chairs_minplayers':
          await promptForInput(interaction, dbq, 'chairs_minplayers', 'الحد الأدنى للاعبين', 'أدخل الحد الأدنى للاعبين (3-10):', 3, 10);
          break;
        case 'edit_chairs_jointime':
          await promptForInput(interaction, dbq, 'timerchairs', 'وقت الانضمام', 'أدخل وقت الانضمام بالثواني (10-300):', 10, 300);
          break;
        case 'edit_chairs_roundtime':
          await promptForInput(interaction, dbq, 'chairs_roundtime', 'وقت الجولة', 'أدخل وقت الجولة بالثواني (5-30):', 5, 30);
          break;
        case 'edit_chairs_startimage':
          await promptForImage(interaction, dbq, 'chairsimage', 'صورة بداية الكراسي');
          break;
        case 'edit_chairs_winimage':
          await promptForImage(interaction, dbq, 'messageimage', 'صورة فوز الكراسي');
          break;
        case 'reset_chairs_settings':
          await resetChairsSettings(interaction, dbq);
          break;
        case 'back_to_main':
          await showServerSettingsFromInteraction(interaction, dbq);
          break;
      }
    } catch (error) {
      console.error('Error handling chairs setting action:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ | حدث خطأ أثناء معالجة الإعداد.', ephemeral: true });
        } else {
          await interaction.reply({ content: '❌ | حدث خطأ أثناء معالجة الإعداد.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }

  async function handleTrapSettingAction(interaction, dbq) {
    try {
      // تأجيل الرد للتفاعلات الجديدة
      if (interaction.isButton() && !interaction.deferred && !interaction.replied) {
        await interaction.deferUpdate();
      }

      switch (interaction.customId) {
        case 'edit_trap_maxplayers':
          await promptForInput(interaction, dbq, 'trap_maxplayers', 'الحد الأقصى للاعبين', 'أدخل الحد الأقصى للاعبين (5-25):', 5, 25);
          break;
        case 'edit_trap_minplayers':
          await promptForInput(interaction, dbq, 'trap_minplayers', 'الحد الأدنى للاعبين', 'أدخل الحد الأدنى للاعبين (2-10):', 2, 10);
          break;
        case 'edit_trap_jointime':
          await promptForInput(interaction, dbq, 'timertrap', 'وقت الانضمام', 'أدخل وقت الانضمام بالثواني (10-300):', 10, 300);
          break;
        case 'edit_trap_gametime':
          await promptForInput(interaction, dbq, 'trap_gametime', 'وقت دور اللاعب', 'أدخل وقت دور اللاعب بالثواني (15-120):', 15, 120);
          break;
        case 'edit_trap_startimage':
          await promptForImage(interaction, dbq, 'trapimage', 'صورة بداية الألغام');
          break;
        case 'edit_trap_winimage':
          await promptForImage(interaction, dbq, 'messageimage', 'صورة فوز الألغام');
          break;
        case 'reset_trap_settings':
          await resetTrapSettings(interaction, dbq);
          break;
        case 'back_to_main':
          await showServerSettingsFromInteraction(interaction, dbq);
          break;
      }
    } catch (error) {
      console.error('Error handling trap setting action:', error);
      try {
        if (interaction.isButton()) {
          await interaction.followUp({ content: '❌ | حدث خطأ أثناء معالجة الإعداد.', ephemeral: true });
        } else {
          await interaction.reply({ content: '❌ | حدث خطأ أثناء معالجة الإعداد.', ephemeral: true });
        }
      } catch (followUpError) {
        console.error('خطأ في إرسال رسالة الخطأ:', followUpError);
      }
    }
  }
}

module.exports = { execute };