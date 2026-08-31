const { AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require("discord.js");
const { createCanvas, loadImage } = require('canvas');
const { gifShopData, gifShopUtils } = require('./helpers/gif.js');
const fs = require('fs');

class GifShopSystem {
  constructor(dbq) {
    this.dbq = dbq;
    this.currentPage = new Map(); // لحفظ الصفحة الحالية لكل مستخدم
    this.previewCache = new Map(); // كاش للمعاينات
    this.bagViewMode = new Map(); // لحفظ وضع عرض الحقيبة (gifs أو items)
  }

  // دالة للتحقق من صحة التفاعل - محسنة
  isValidInteraction(interaction) {
    try {
      // التحقق من أن التفاعل موجود وليس null
      if (!interaction) return false;
      
      // التحقق من أن التفاعل لم ينتهي صلاحيته (15 دقيقة)
      const now = Date.now();
      const interactionTime = interaction.createdTimestamp;
      const maxAge = 15 * 60 * 1000; // 15 دقيقة
      
      if (now - interactionTime > maxAge) {
        console.warn('Interaction expired');
        return false;
      }
      
      // التحقق من حالة التفاعل
      return !interaction.replied && !interaction.deferred;
    } catch (error) {
      console.error('Error checking interaction validity:', error);
      return false;
    }
  }

  // دالة آمنة للاستجابة للتفاعل - محسنة
  async safeReply(interaction, options) {
    try {
      // التحقق من صحة التفاعل أولاً
      if (!interaction) {
        console.error('Interaction is null or undefined');
        return null;
      }

      // التحقق من أن التفاعل لم ينتهي صلاحيته
      const now = Date.now();
      const interactionTime = interaction.createdTimestamp;
      const maxAge = 14 * 60 * 1000; // 14 دقيقة للأمان
      
      if (now - interactionTime > maxAge) {
        console.warn('Interaction expired, cannot respond');
        return null;
      }

      // محاولة الاستجابة بناءً على حالة التفاعل
      if (!interaction.replied && !interaction.deferred) {
        return await interaction.reply(options);
      } else if (interaction.deferred) {
        return await interaction.editReply(options);
      } else if (interaction.replied) {
        return await interaction.editReply(options);
      } else {
        console.warn('Cannot respond to interaction - unknown state');
        return null;
      }
    } catch (error) {
      console.error('Safe reply error:', error);
      
      // لا نحاول followUp هنا لأنه قد يسبب مشاكل إضافية
      // بدلاً من ذلك، نعيد null ونتعامل مع الخطأ في المستوى الأعلى
      return null;
    }
  }

  // دالة آمنة لتحديث التفاعل
  async safeUpdate(interaction, options) {
    try {
      if (!interaction || interaction.replied || interaction.deferred) {
        return null;
      }
      
      const now = Date.now();
      const interactionTime = interaction.createdTimestamp;
      const maxAge = 14 * 60 * 1000;
      
      if (now - interactionTime > maxAge) {
        console.warn('Interaction expired, cannot update');
        return null;
      }

      return await interaction.update(options);
    } catch (error) {
      console.error('Safe update error:', error);
      return null;
    }
  }

  // عرض متجر الصور - محدث لنقاط الروليت
  async showGifShop(interaction, page = 0) {
    try {
      const userId = interaction.user.id;
      const guildId = interaction.guild.id;
      
      // الحصول على نقاط الروليت بدلاً من النقاط العامة
      const userRoulettePoints = await this.dbq.get(`roulette_points_${guildId}.${userId}`) || 0;
      const userVipStatus = await this.dbq.get(`vip_${guildId}.${userId}`) || false;
      const userFirstTime = await this.dbq.get(`firstTimeGifShop_${userId}`) === null;
      
      // حفظ الصفحة الحالية
      this.currentPage.set(userId, page);
      
      // حساب الصور للصفحة الحالية
      const itemsPerPage = gifShopData.settings.itemsPerPage;
      const startIndex = page * itemsPerPage;
      const endIndex = startIndex + itemsPerPage;
      const currentPageGifs = gifShopData.gifs.slice(startIndex, endIndex);
      
      if (currentPageGifs.length === 0) {
        const response = await this.safeReply(interaction, {
          content: '❌ لا توجد صور في هذه الصفحة!',
          ephemeral: true
        });
        return response;
      }

      // إنشاء canvas للمعاينة مع نقاط الروليت
      const previewCanvas = await this.createGifPreviewCanvas(currentPageGifs, userRoulettePoints, userVipStatus, userFirstTime);
      const attachment = new AttachmentBuilder(previewCanvas.toBuffer(), { name: 'gif_shop_preview.png' });

      // إنشاء الأزرار مع نقاط الروليت
      const components = await this.createShopButtons(currentPageGifs, page, userRoulettePoints);

      // إنشاء embed محدث
      const embed = new EmbedBuilder()
        .setTitle(gifShopData.settings.shopTitle)
        .setDescription(`${gifShopData.settings.shopDescription}\n\n🕹 **نقاط الروليت:** ${userRoulettePoints}\n📄 **الصفحة:** ${page + 1}/${Math.ceil(gifShopData.gifs.length / itemsPerPage)}`)
        .setImage('attachment://gif_shop_preview.png')
        .setColor('#FFFFFF')
        .setFooter({ text: 'اختر الصوره التي تضهر عندما تطرد شخص من الروليت | يمكن الشراء بنقاط الروليت فقط' });

      const response = {
        embeds: [embed],
        files: [attachment],
        components,
        ephemeral: true
      };

      return await this.safeReply(interaction, response);

    } catch (error) {
      console.error('Error in showGifShop:', error);
      
      try {
        return await this.safeReply(interaction, {
          content: '❌ حدث خطأ في عرض متجر الصور!',
          ephemeral: true
        });
      } catch (responseError) {
        console.error('Error sending error response:', responseError);
        return null;
      }
    }
  }

  // إنشاء canvas المعاينة - بدون تغيير
  async createGifPreviewCanvas(gifs, userPoints, isVip, isNewUser) {
    const settings = gifShopData.settings;
    const canvas = createCanvas(settings.canvasWidth, settings.canvasHeight);
    const ctx = canvas.getContext('2d');

    

    // رسم العنوان مع تأثير الظل
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold 28px cairo`;
    ctx.textAlign = 'center';
    ctx.fillText(settings.shopTitle, canvas.width / 2, 40);
    ctx.restore();

    // حساب المواضع للصور (4 صور في صف واحد)
    const itemWidth = settings.previewSize;
    const itemHeight = settings.previewSize + 90; // إضافة مساحة للنص
    const padding = 20;
    const totalWidth = (4 * itemWidth) + (3 * padding);
    const startX = (canvas.width - totalWidth) / 2;
    const startY = 70;

    // رسم كل صورة
    for (let i = 0; i < gifs.length && i < 4; i++) {
      const gif = gifs[i];
      const x = startX + i * (itemWidth + padding);
      const y = startY;

      await this.drawGifPreview(ctx, gif, x, y, itemWidth, userPoints, isVip, isNewUser);
    }

    return canvas;
  }

  // رسم معاينة صورة واحدة - بدون تغيير
  async drawGifPreview(ctx, gif, x, y, size, userPoints, isVip, isNewUser) {
    const settings = gifShopData.settings;
    const gifInfo = gifShopUtils.formatGifInfo(gif, userPoints, isVip, isNewUser);

    try {
      // محاولة تحميل الصورة
      const gifPath = gifShopUtils.getGifPath(gif.fileName);
      let image;
      
      if (fs.existsSync(gifPath)) {
        image = await loadImage(gifPath);
      } else {
        // صورة افتراضية في حالة عدم وجود الصورة
        image = await this.createPlaceholderImage(gif.name);
      }

      // رسم الخلفية مع تدرج جميل
      const gradient = ctx.createLinearGradient(x, y, x, y + size + 80);
      gradient.addColorStop(0, '#2C3E50');
      gradient.addColorStop(0.3, '#34495E');
      gradient.addColorStop(1, '#2C3E50');
      ctx.fillStyle = gradient;
      ctx.fillRect(x - 5, y - 5, size + 10, size + 90);

      // رسم الإطار الخارجي
      ctx.strokeStyle = gifInfo.canAfford ? '#3498DB' : '#E74C3C';
      ctx.lineWidth = 4;
      ctx.strokeRect(x - 5, y - 5, size + 10, size + 90);

      // رسم إطار داخلي للصورة
      ctx.strokeStyle = gifInfo.rarityColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, size, size);

      // رسم الصورة مع تحسينات
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;
      ctx.drawImage(image, x + 2, y + 2, size - 4, size - 4);
      ctx.restore();

      // رسم خلفية الرقم
      ctx.fillStyle = gifInfo.rarityColor;
      ctx.beginPath();
      // استخدام دالة مخصصة لرسم مستطيل دائري
      this.roundRect(ctx, x + 5, y + 5, 35, 25, 5);
      ctx.fill();

      // رسم رقم الصورة
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold 18px cairo`;
      ctx.textAlign = 'center';
      ctx.fillText(`${gif.id}`, x + 22, y + 22);

      // رسم اسم الصورة
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold 16px cairo`;
      ctx.textAlign = 'center';
      const nameY = y + size + 20;
      this.wrapText(ctx, gif.name, x + size / 2, nameY, size - 10, 18);

      // رسم السعر بتصميم جميل
      ctx.fillStyle = gifInfo.canAfford ? '#27AE60' : '#E74C3C';
      ctx.font = `bold 18px cairo`;
      // عرض السعر النهائي فقط
      ctx.fillText(`${gifInfo.displayPrice}$`, x + size / 2, y + size + 45);

      // رسم رمز النادرية والفئة
      ctx.fillStyle = '#F39C12';
      ctx.font = '24px cairo';
      ctx.fillText(`${gifInfo.rarityEmoji}${gifInfo.categoryEmoji}`, x + size / 2, y + size + 70);

    } catch (error) {
      console.error(`Error drawing gif preview for ${gif.fileName}:`, error);
      // رسم مربع خطأ مع تصميم أفضل
      const gradient = ctx.createLinearGradient(x, y, x, y + size);
      gradient.addColorStop(0, '#E74C3C');
      gradient.addColorStop(1, '#C0392B');
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, size, size);
      
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px cairo';
      ctx.textAlign = 'center';
      ctx.fillText('❌', x + size / 2, y + size / 2 - 10);
      ctx.fillText('خطأ في التحميل', x + size / 2, y + size / 2 + 10);
    }
  }

  // إنشاء صورة افتراضية - بدون تغيير
  async createPlaceholderImage(name) {
    const canvas = createCanvas(180, 180);
    const ctx = canvas.getContext('2d');
    
    // رسم خلفية متدرجة
    const gradient = ctx.createLinearGradient(0, 0, 0, 180);
    gradient.addColorStop(0, '#34495E');
    gradient.addColorStop(0.5, '#2C3E50');
    gradient.addColorStop(1, '#34495E');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 180, 180);
    
    // رسم إطار
    ctx.strokeStyle = '#3498DB';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 176, 176);
    
    // رسم أيقونة
    ctx.fillStyle = '#BDC3C7';
    ctx.font = 'bold 40px cairo';
    ctx.textAlign = 'center';
    ctx.fillText('🖼️', 90, 70);
    
    // رسم النص
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px cairo';
    ctx.fillText('صورة غير متاحة', 90, 100);
    
    ctx.font = '12px cairo';
    this.wrapText(ctx, name, 90, 120, 160, 14);
    
    return canvas;
  }

  // تقسيم النص لعدة أسطر - بدون تغيير
  wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let currentY = y;

    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      const testWidth = metrics.width;
      
      if (testWidth > maxWidth && n > 0) {
        ctx.fillText(line, x, currentY);
        line = words[n] + ' ';
        currentY += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, x, currentY);
  }

  // دالة مساعدة لرسم مستطيل دائري الزوايا - بدون تغيير
  roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  // إنشاء أزرار المتجر - بدون تغيير
  async createShopButtons(gifs, currentPage, userPoints) {
    const components = [];
    
    // صف أزرار الشراء (4 صور فقط)
    const buyButtons = [];
    for (let i = 0; i < gifs.length && i < 4; i++) {
      const gif = gifs[i];
      const gifInfo = gifShopUtils.formatGifInfo(gif, userPoints);
      
      buyButtons.push(
        new ButtonBuilder()
          .setCustomId(`buy_gif_${gif.id}`)
          .setLabel(`${gif.id} - ${gifInfo.displayPrice}`)
          .setEmoji('<:buy:1399026947954184253>')
          .setStyle(gifInfo.canAfford ? ButtonStyle.Secondary : ButtonStyle.Danger)
          .setDisabled(!gifInfo.canAfford)
      );
    }
    
    if (buyButtons.length > 0) {
      components.push(new ActionRowBuilder().addComponents(buyButtons));
    }

    // صف أزرار التنقل
    const navigationButtons = [];
    
    // زر الصفحة السابقة
    if (currentPage > 0) {
      navigationButtons.push(
        new ButtonBuilder()
          .setCustomId(`gif_shop_page_${currentPage - 1}`)
          .setLabel('السابق')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji('<:arrow_extra1:1394370839964815362>')
      );
    }

    // زر رقم الصفحة الحالية
    const totalPages = Math.ceil(gifShopData.gifs.length / gifShopData.settings.itemsPerPage);
    navigationButtons.push(
      new ButtonBuilder()
        .setCustomId('current_page_info')
        .setLabel(`${currentPage + 1}/${totalPages}`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true)
    );

    // زر الصفحة التالية
    if (currentPage < totalPages - 1) {
      navigationButtons.push(
        new ButtonBuilder()
          .setCustomId(`gif_shop_page_${currentPage + 1}`)
          .setLabel('التالي')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji('<:arrow_extra:1394370838664446134>')
      );
    }

    if (navigationButtons.length > 0) {
      components.push(new ActionRowBuilder().addComponents(navigationButtons));
    }

    // صف الأزرار الإضافية
    const extraButtons = [
      new ButtonBuilder()
        .setCustomId('my_gif_bag')
        .setLabel('حقيبتي')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji('<:backpack:1399026940094185563>'),
      new ButtonBuilder()
        .setCustomId('close_gif_shop')
        .setLabel('إغلاق')
        .setStyle(ButtonStyle.Danger)
        .setEmoji('<:cross:1399031457028247713>')
    ];

    components.push(new ActionRowBuilder().addComponents(extraButtons));

    return components;
  }

  // شراء صورة - محدث لنقاط الروليت
  async buyGif(interaction, gifId) {
    try {
      const userId = interaction.user.id;
      const guildId = interaction.guild.id;
      
      const gif = gifShopUtils.getGifById(gifId);
      if (!gif) {
        return await this.safeReply(interaction, {
          content: gifShopData.messages.gifNotFound,
          ephemeral: true
        });
      }

      // فحص نقاط الروليت بدلاً من النقاط العامة
      const userRoulettePoints = await this.dbq.get(`roulette_points_${guildId}.${userId}`) || 0;
      const userVipStatus = await this.dbq.get(`vip_${guildId}.${userId}`) || false;
      const userFirstTime = await this.dbq.get(`firstTimeGifShop_${userId}`) === null;
      
      const priceInfo = gifShopUtils.calculatePrice(gifId, userId, userVipStatus, userFirstTime);
      
      if (userRoulettePoints < priceInfo.finalPrice) {
        return await this.safeReply(interaction, {
          content: `${gifShopData.messages.insufficientFunds}\n🕹 تحتاج إلى ${priceInfo.finalPrice} نقطة روليت، لديك ${userRoulettePoints} نقطة فقط.\n\n💡 **ملاحظة:** يمكن الشراء بنقاط الروليت فقط!`,
          ephemeral: true
        });
      }

      // فحص إذا كان يملك الصورة بالفعل
      const ownedGifs = await this.dbq.get(`owned_gifs_${guildId}.${userId}`) || [];
      if (ownedGifs.includes(gifId)) {
        return await this.safeReply(interaction, {
          content: gifShopData.messages.alreadyOwned,
          ephemeral: true
        });
      }

      // تنفيذ الشراء باستخدام نقاط الروليت
      await this.dbq.set(`roulette_points_${guildId}.${userId}`, userRoulettePoints - priceInfo.finalPrice);
      ownedGifs.push(gifId);
      await this.dbq.set(`owned_gifs_${guildId}.${userId}`, ownedGifs);

      // تعيين الصورة كافتراضية إذا كانت الأولى
      const equippedGif = await this.dbq.get(`equipped_gif_${guildId}.${userId}`);
      if (!equippedGif) {
        await this.dbq.set(`equipped_gif_${guildId}.${userId}`, gifId);
      }

      // إزالة علامة المستخدم الجديد
      if (userFirstTime) {
        await this.dbq.set(`firstTimeGifShop_${userId}`, false);
      }

      // رسالة النجاح محدثة
      const successEmbed = new EmbedBuilder()
        .setTitle('✅ تم الشراء بنجاح!')
        .setDescription(`تم شراء **${gif.name}** بنجاح!`)
        .addFields(
          { name: '🕹 السعر المدفوع', value: `${priceInfo.finalPrice} نقطة روليت`, inline: true },
          { name: '🕹 نقاط الروليت المتبقية', value: `${userRoulettePoints - priceInfo.finalPrice} نقطة`, inline: true }
        )
        .setColor('#f7fff9')
        .setTimestamp()
        .setFooter({ text: 'تم الشراء باستخدام نقاط الروليت' });

      if (priceInfo.appliedDiscounts.length > 0) {
        successEmbed.addFields({
          name: '🎉 الخصومات المطبقة',
          value: priceInfo.appliedDiscounts.join('\n'),
          inline: false
        });
      }

      return await this.safeReply(interaction, {
        embeds: [successEmbed],
        ephemeral: true
      });

    } catch (error) {
      console.error('Error in buyGif:', error);
      return await this.safeReply(interaction, {
        content: '❌ حدث خطأ أثناء الشراء!',
        ephemeral: true
      });
    }
  }

  // عرض الحقيبة الرئيسية مع اختيار نوع المحتوى - بدون تغيير
  async showMyGifBag(interaction) {
    try {
      const userId = interaction.user.id;
      const guildId = interaction.guild.id;
      
      // الحصول على عدد الصور والخصائص المملوكة
      const ownedGifs = await this.dbq.get(`owned_gifs_${guildId}.${userId}`) || [];
      const ownedItems = await this.dbq.get(`owned_items_${guildId}.${userId}`) || [];

      // إنشاء embed للحقيبة الرئيسية
      const embed = new EmbedBuilder()
        .setTitle('🎒 حقيبتي')
        .setDescription('اختر ما تريد عرضه من حقيبتك:')
        .addFields(
          { name: 'الصور المتحركة', value: `${ownedGifs.length} صورة`, inline: true },
          { name: 'الخصائص والعناصر', value: `${ownedItems.length} خاصية`, inline: true }
        )
        .setColor('#f7fff9')
        .setTimestamp();

      // إنشاء أزرار الاختيار
      const components = [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('bag_view_gifs')
            .setLabel('الصور')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('<:gifs:1400205436422062140>'),
          new ButtonBuilder()
            .setCustomId('bag_view_items')
            .setLabel('الخصائص')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('<:blur:1377868573715726396>'),
          new ButtonBuilder()
            .setCustomId('back_to_gif_shop')
            .setLabel('العودة للمتجر')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('<:shoppingbag:1399026957902938323>'),
          new ButtonBuilder()
            .setCustomId('close_gif_shop')
            .setLabel('إغلاق')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('<:cross:1398678334573117531>')
        )
      ];

      return await this.safeReply(interaction, {
        embeds: [embed],
        components,
        ephemeral: true
      });

    } catch (error) {
      console.error('Error in showMyGifBag:', error);
      return await this.safeReply(interaction, {
        content: '❌ حدث خطأ في عرض الحقيبة!',
        ephemeral: true
      });
    }
  }

  // عرض الصور المتحركة في الحقيبة - مُصحح
  async showGifsInBag(interaction) {
    try {
      const userId = interaction.user.id;
      const guildId = interaction.guild.id;
      
      const ownedGifs = await this.dbq.get(`owned_gifs_${guildId}.${userId}`) || [];
      const equippedGif = await this.dbq.get(`equipped_gif_${guildId}.${userId}`);
      
      if (ownedGifs.length === 0) {
        return await this.safeReply(interaction, {
          content: '❌ لا تملك أي صور متحركة حالياً!\n🕹 يمكنك شراء صور من المتجر باستخدام نقاط الروليت.',
          ephemeral: true
        });
      }

      // إنشاء embed للصور
      const embed = new EmbedBuilder()
        .setTitle('🎨 الصور ')
        .setDescription('الصور المتحركة التي تملكها:')
        .setColor('#f7fff9')
        .setTimestamp();

      // إضافة الصور المملوكة
      let description = '';
      for (const gifId of ownedGifs) {
        const gif = gifShopUtils.getGifById(gifId);
        if (gif) {
          const isEquipped = equippedGif === gifId;
          const status = isEquipped ? '✅ مُجهزة' : ' غير مُجهزة';
          description += `**${gif.id}.** ${gif.name} ${gif.rarityEmoji || ''} - ${status}\n`;
        }
      }

      embed.setDescription(`الصور المتحركة التي تملكها:\n\n${description}`);

      // إنشاء أزرار التجهيز
      const components = [];
      const equipButtons = [];
      
      for (let i = 0; i < ownedGifs.length && i < 5; i++) {
        const gifId = ownedGifs[i];
        const gif = gifShopUtils.getGifById(gifId);
        if (gif) {
          equipButtons.push(
            new ButtonBuilder()
              .setCustomId(`equip_gif_${gifId}`)
              .setLabel(`**${gif.id}.**`)
              .setStyle(equippedGif === gifId ? ButtonStyle.Success : ButtonStyle.Secondary)
              .setDisabled(equippedGif === gifId)
          );
        }
      }

      if (equipButtons.length > 0) {
        components.push(new ActionRowBuilder().addComponents(equipButtons));
      }

      // أزرار إضافية للصور الأخرى إذا كان هناك أكثر من 5
      if (ownedGifs.length > 5) {
        const equipButtons2 = [];
        for (let i = 5; i < ownedGifs.length && i < 10; i++) {
          const gifId = ownedGifs[i];
          const gif = gifShopUtils.getGifById(gifId);
          if (gif) {
            equipButtons2.push(
              new ButtonBuilder()
                .setCustomId(`equip_gif_${gifId}`)
                .setLabel(`تجهيز ${gif.id}`)
                .setStyle(equippedGif === gifId ? ButtonStyle.Success : ButtonStyle.Secondary)
                .setDisabled(equippedGif === gifId)
            );
          }
        }
        if (equipButtons2.length > 0) {
          components.push(new ActionRowBuilder().addComponents(equipButtons2));
        }
      }

      // أزرار التنقل
      components.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('my_gif_bag')
            .setLabel('العودة للحقيبة')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('<:backpack:1399026940094185563>'),
          new ButtonBuilder()
            .setCustomId('back_to_gif_shop')
            .setLabel('العودة للمتجر')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('<:shoppingbag:1399026957902938323>'),
          new ButtonBuilder()
            .setCustomId('close_gif_shop')
            .setLabel('إغلاق')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('❌')
        )
      );

      return await this.safeReply(interaction, {
        embeds: [embed],
        components,
        ephemeral: true
      });

    } catch (error) {
      console.error('Error in showGifsInBag:', error);
      return await this.safeReply(interaction, {
        content: '❌ حدث خطأ في عرض الصور!',
        ephemeral: true
      });
    }
  }

  // عرض الخصائص والعناصر في الحقيبة - محدث للإشارة لنقاط الروليت
  async showItemsInBag(interaction) {
    try {
      const userId = interaction.user.id;
      const guildId = interaction.guild.id;
      
      // الحصول على العناصر المملوكة
      const ownedItems = await this.dbq.get(`owned_items_${guildId}.${userId}`) || [];
      
      // قائمة العناصر المتاحة
      const availableItems = [
        { id: 'shield', name: '🛡️ الحماية', description: 'يحميك من الطرد مرة واحدة' },
        { id: 'counter_attack', name: '⚔️ الهجمة المرتدة', description: 'يعيد الطرد لمن حاول طردك' },
        { id: 'swap', name: '🔄 التبديل', description: 'يبدل مكانك مع شخص آخر' },
        { id: 'revive', name: '🩹 الإنعاش', description: 'يعيد لاعب مطرود للعبة' },
        { id: 'bomb', name: '💣 القنبلة', description: 'يطرد 3 لاعبين عشوائياً' },
      ];

      if (ownedItems.length === 0) {
        return await this.safeReply(interaction, {
          content: '❌ لا تملك أي خصائص أو عناصر حالياً!\n🕹 يمكنك الحصول عليها من متجر العناصر باستخدام نقاط الروليت أو كمكافآت.',
          ephemeral: true
        });
      }

      // إنشاء embed للعناصر
      const embed = new EmbedBuilder()
        .setTitle('⚡ خصائصي وعناصري')
        .setDescription('الخصائص والعناصر التي تملكها:')
        .setColor('#dfe1dc')
        .setTimestamp();

      // إضافة العناصر المملوكة
      let description = '';
      for (const itemId of ownedItems) {
        const item = availableItems.find(i => i.id === itemId);
        if (item) {
          const count = await this.dbq.get(`item_count_${guildId}.${userId}.${itemId}`) || 1;
          description += `${item.name} x${count}\n${item.description}\n\n`;
        }
      }

      embed.setDescription(`الخصائص والعناصر التي تملكها:\n\n${description}`);

      // أزرار التنقل
      const components = [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('my_gif_bag')
            .setLabel('العودة للحقيبة')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('<:backpack:1399026940094185563>'),
          new ButtonBuilder()
            .setCustomId('back_to_gif_shop')
            .setLabel('العودة للمتجر')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('<:shoppingbag:1352911774105735199>'),
          new ButtonBuilder()
            .setCustomId('close_gif_shop')
            .setLabel('إغلاق')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('<:cross:1399031457028247713>')
        )
      ];

      return await this.safeReply(interaction, {
        embeds: [embed],
        components,
        ephemeral: true
      });

    } catch (error) {
      console.error('Error in showItemsInBag:', error);
      return await this.safeReply(interaction, {
        content: '❌ حدث خطأ في عرض الخصائص!',
        ephemeral: true
      });
    }
  }

  // تجهيز صورة - محسن
  async equipGif(interaction, gifId) {
    try {
      const userId = interaction.user.id;
      const guildId = interaction.guild.id;
      
      const ownedGifs = await this.dbq.get(`owned_gifs_${guildId}.${userId}`) || [];
      
      if (!ownedGifs.includes(gifId)) {
        return await this.safeReply(interaction, {
          content: '❌ لا تملك هذه الصورة!',
          ephemeral: true
        });
      }

      await this.dbq.set(`equipped_gif_${guildId}.${userId}`, gifId);
      
      const gif = gifShopUtils.getGifById(gifId);
      return await this.safeReply(interaction, {
        content: `✅ تم تجهيز صورة **${gif.name}** بنجاح! ستظهر عند طرد اللاعبين.`,
        ephemeral: true
      });

    } catch (error) {
      console.error('Error in equipGif:', error);
      return await this.safeReply(interaction, {
        content: '❌ حدث خطأ في تجهيز الصورة!',
        ephemeral: true
      });
    }
  }

  // الحصول على الصورة المُجهزة للاعب - بدون تغيير
  async getEquippedGif(userId, guildId) {
    try {
      const equippedGifId = await this.dbq.get(`equipped_gif_${guildId}.${userId}`);
      if (!equippedGifId) return null;

      const gif = gifShopUtils.getGifById(equippedGifId);
      if (!gif) return null;

      const gifPath = gifShopUtils.getGifPath(gif.fileName);
      if (fs.existsSync(gifPath)) {
        return {
          path: gifPath,
          name: gif.fileName,
          gifData: gif
        };
      }

      return null;
    } catch (error) {
      console.error('Error getting equipped gif:', error);
      return null;
    }
  }

  // معالج الأحداث للأزرار - محسن
  async handleButtonInteraction(interaction) {
    const customId = interaction.customId;

    try {
      // التحقق من صحة التفاعل قبل المعالجة
      if (!this.isValidInteraction(interaction)) {
        console.warn('Invalid interaction, skipping');
        return;
      }

      if (customId.startsWith('buy_gif_')) {
        const gifId = parseInt(customId.replace('buy_gif_', ''));
        await this.buyGif(interaction, gifId);
      } 
      else if (customId.startsWith('gif_shop_page_')) {
        const page = parseInt(customId.replace('gif_shop_page_', ''));
        await this.showGifShop(interaction, page);
      }
      else if (customId === 'my_gif_bag') {
        await this.showMyGifBag(interaction);
      }
      else if (customId === 'bag_view_gifs') {
        // حفظ وضع العرض
        this.bagViewMode.set(interaction.user.id, 'gifs');
        await this.showGifsInBag(interaction);
      }
      else if (customId === 'bag_view_items') {
        // حفظ وضع العرض
        this.bagViewMode.set(interaction.user.id, 'items');
        await this.showItemsInBag(interaction);
      }
      else if (customId === 'back_to_gif_shop') {
        const currentPage = this.currentPage.get(interaction.user.id) || 0;
        await this.showGifShop(interaction, currentPage);
      }
      else if (customId.startsWith('equip_gif_')) {
        const gifId = parseInt(customId.replace('equip_gif_', ''));
        await this.equipGif(interaction, gifId);
        
        // إعادة عرض صفحة الصور بعد التجهيز
        setTimeout(async () => {
          try {
            // إنشاء تفاعل وهمي لإعادة العرض
            const fakeInteraction = {
              ...interaction,
              replied: false,
              deferred: false,
              customId: 'bag_view_gifs'
            };
            await this.showGifsInBag(fakeInteraction);
          } catch (error) {
            console.error('Error refreshing gifs page after equip:', error);
          }
        }, 1000);
      }
      else if (customId === 'current_page_info') {
        // لا تفعل شيئاً - هذا الزر للعرض فقط
        if (this.isValidInteraction(interaction)) {
          try {
            await interaction.deferUpdate();
          } catch (error) {
            console.error('Error deferring update:', error);
          }
        }
      }
      else if (customId === 'close_gif_shop') {
        // تنظيف البيانات المؤقتة
        this.currentPage.delete(interaction.user.id);
        this.bagViewMode.delete(interaction.user.id);
        
        try {
          if (this.isValidInteraction(interaction)) {
            await this.safeUpdate(interaction, {
              content: '✅ تم إغلاق المتجر.',
              embeds: [],
              components: [],
              files: []
            });
          }
        } catch (error) {
          console.error('Error closing shop:', error);
        }
      }
    } catch (error) {
      console.error('Error handling button interaction:', error);
      
      // محاولة إرسال رسالة خطأ فقط إذا كان التفاعل صالحاً
      if (this.isValidInteraction(interaction)) {
        try {
          await this.safeReply(interaction, {
            content: '❌ حدث خطأ في معالجة طلبك!',
            ephemeral: true
          });
        } catch (replyError) {
          console.error('Error sending error reply:', replyError);
        }
      }
    }
  }

  // إضافة متجر الصور إلى الروليت - محسن
  static integratWithRouletteShop(client, dbq, has_play, config, utils) {
    const gifShop = new GifShopSystem(dbq);

    client.on('interactionCreate', async interaction => {
      if (!interaction.isButton()) return;

      // التحقق من صحة التفاعل قبل المعالجة
      if (!gifShop.isValidInteraction(interaction)) {
        console.warn('Invalid interaction in roulette integration');
        return;
      }

      // التعامل مع زر متجر الصور في الروليت
      if (interaction.customId === 'gif_shop_roulette') {
        await gifShop.showGifShop(interaction);
      }
      // التعامل مع أزرار متجر الصور
      else if (interaction.customId.startsWith('buy_gif_') || 
               interaction.customId.startsWith('gif_shop_page_') ||
               interaction.customId === 'my_gif_bag' || 
               interaction.customId === 'bag_view_gifs' ||
               interaction.customId === 'bag_view_items' ||
               interaction.customId === 'back_to_gif_shop' ||
               interaction.customId.startsWith('equip_gif_') ||
               interaction.customId === 'current_page_info' ||
               interaction.customId === 'close_gif_shop') {
        await gifShop.handleButtonInteraction(interaction);
      }
    });

    return gifShop;
  }

  // دالة لإرسال الصورة عند الطرد - بدون تغيير
  static async sendKickGif(message, kickedUserId, kickerUserId, dbq) {
    try {
      const gifShop = new GifShopSystem(dbq);
      const kickerGif = await gifShop.getEquippedGif(kickerUserId, message.guild.id);
      
      if (kickerGif) {
        const attachment = new AttachmentBuilder(kickerGif.path, { name: kickerGif.name });
        
        // إرسال الصورة مع رسالة الطرد
        await message.channel.send({
          content: `💥 **تأثير خاص من <@${kickerUserId}>!**`,
          files: [attachment]
        });
      }
    } catch (error) {
      console.error('Error sending equipped GIF:', error);
    }
  }

  // دالة لإضافة عنصر للاعب - بدون تغيير
  async addItemToPlayer(userId, guildId, itemId, count = 1) {
    try {
      const ownedItems = await this.dbq.get(`owned_items_${guildId}.${userId}`) || [];
      
      // إضافة العنصر للقائمة إذا لم يكن موجوداً
      if (!ownedItems.includes(itemId)) {
        ownedItems.push(itemId);
        await this.dbq.set(`owned_items_${guildId}.${userId}`, ownedItems);
      }
      
      // زيادة عدد العنصر
      const currentCount = await this.dbq.get(`item_count_${guildId}.${userId}.${itemId}`) || 0;
      await this.dbq.set(`item_count_${guildId}.${userId}.${itemId}`, currentCount + count);
      
      return true;
    } catch (error) {
      console.error('Error adding item to player:', error);
      return false;
    }
  }

  // دالة لإزالة عنصر من اللاعب - بدون تغيير
  async removeItemFromPlayer(userId, guildId, itemId, count = 1) {
    try {
      const currentCount = await this.dbq.get(`item_count_${guildId}.${userId}.${itemId}`) || 0;
      
      if (currentCount <= 0) {
        return false; // لا يملك العنصر
      }
      
      const newCount = Math.max(0, currentCount - count);
      await this.dbq.set(`item_count_${guildId}.${userId}.${itemId}`, newCount);
      
      // إزالة العنصر من القائمة إذا أصبح العدد 0
      if (newCount === 0) {
        const ownedItems = await this.dbq.get(`owned_items_${guildId}.${userId}`) || [];
        const updatedItems = ownedItems.filter(item => item !== itemId);
        await this.dbq.set(`owned_items_${guildId}.${userId}`, updatedItems);
      }
      
      return true;
    } catch (error) {
      console.error('Error removing item from player:', error);
      return false;
    }
  }

  // دالة للتحقق من وجود عنصر لدى اللاعب - بدون تغيير
  async hasItem(userId, guildId, itemId) {
    try {
      const count = await this.dbq.get(`item_count_${guildId}.${userId}.${itemId}`) || 0;
      return count > 0;
    } catch (error) {
      console.error('Error checking item:', error);
      return false;
    }
  }
}

// دالة مساعدة لإضافة زر متجر الصور إلى أزرار الروليت - بدون تغيير
function addGifShopButtonToRoulette() {
  return new ButtonBuilder()
    .setCustomId('gif_shop_roulette')
    .setLabel('متجر الصور')
    .setEmoji('<:gifs:1400205436422062140>')
    .setStyle(ButtonStyle.Secondary);
}

// دوال الأوامر - محسنة
function setupGifShopCommands(client, dbq, utils) {
  const { prefix, owners } = utils;

  client.on('messageCreate', async message => {
    if (!message.guild || message.author.bot) return;
    let args = message.content.split(" ");

    // أمر متجر الصور
    if (args[0] === prefix + "متجر_الصور") {
      const gifShop = new GifShopSystem(dbq);
      
      // إنشاء تفاعل وهمي محسن
      const fakeInteraction = {
        user: message.author,
        guild: message.guild,
        createdTimestamp: Date.now(),
        replied: false,
        deferred: false,
        isRepliable: () => true,
        reply: async (options) => {
          return await message.channel.send(options);
        },
        editReply: async (options) => {
          return await message.channel.send(options);
        }
      };
      
      await gifShop.showGifShop(fakeInteraction);
    }

    // أمر حقيبة الصور
    if (args[0] === prefix + "حقيبة_الصور") {
      const gifShop = new GifShopSystem(dbq);
      
      const fakeInteraction = {
        user: message.author,
        guild: message.guild,
        createdTimestamp: Date.now(),
        replied: false,
        deferred: false,
        isRepliable: () => true,
        reply: async (options) => {
          return await message.channel.send(options);
        },
        editReply: async (options) => {
          return await message.channel.send(options);
        }
      };
      
      await gifShop.showMyGifBag(fakeInteraction);
    }

    // باقي الأوامر تبقى كما هي...
    // [يمكنك إضافة باقي الأوامر هنا إذا أردت]
  });
}

module.exports = {
  GifShopSystem,
  addGifShopButtonToRoulette,
  setupGifShopCommands
};