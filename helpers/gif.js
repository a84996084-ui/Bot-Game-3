// gif.js - إعدادات وأسعار متجر الصور المتحركة

const gifShopData = {
  // إعدادات عامة للمتجر
  settings: {
    itemsPerPage: 4,            // عدد الصور في كل صفحة
    previewSize: 160,           // حجم الصورة في المعاينة (pixels)
    canvasWidth: 800,           // عرض الكانفاس
    canvasHeight: 600,          // ارتفاع الكانفاس
    itemsPerRow: 4,             // عدد الصور في كل صف
    backgroundColor: 'transparent', // خلفية شفافة
    textColor: '#FFFFFF',       // لون النص
    borderColor: '#3498DB',     // لون الحدود
    selectedColor: '#E74C3C',   // لون الصورة المحددة
    priceTextSize: '16px',      // حجم خط السعر
    numberTextSize: '18px',     // حجم خط الرقم
    titleTextSize: '24px',      // حجم خط العنوان
    shopTitle: '🎨 متجر الصور ',
    shopDescription: 'اختر صورة مميزة تظهر عند طرد اللاعبين!'
  },

  // ألوان النادرية
  rarityColors: {
    common: '#95A5A6',      // رمادي
    rare: '#3498DB',        // أزرق
    epic: '#9B59B6',        // بنفسجي
    legendary: '#F1C40F'    // ذهبي
  },





  // قائمة الصور المتاحة في المتجر
  gifs: [
    {
      id: 1,
      name: 'باي باي',
      fileName: 'bye-bye.gif',
      price: 30,
      rarity: 'common',        // common, rare, epic, legendary
      category: 'action',      // action, funny, anime, gaming, special
      unlocked: true,          // متاح للشراء من البداية
      limited: false           // ليس محدود الوقت
    },
    {
      id: 4,
      name: 'ضحكة',
      fileName: 'haha.png',
      price: 30,
      rarity: 'rare',
      category: 'action',
      unlocked: true,
      limited: false
    },
    {
      id: 5,
      name: '441',
      fileName: 'koksa.gif',
      price: 30,
      rarity: 'epic',
      category: 'anime',
      unlocked: true,
      limited: false
    },
    {
      id: 7,
      name: 'gtfo',
      fileName: 'gtfo.gif',
      price: 30,
      rarity: 'epic',
      category: 'action',
      unlocked: true,
      limited: false
    },
    {
      id: 8,
      name: 'معصب',
      fileName: 'angry.gif',
      price: 30,
      rarity: 'common',
      category: 'funny',
      unlocked: true,
      limited: false
    },
  ],

  // رسائل النظام
  messages: {
    insufficientFunds: 'ليس لديك نقاط كافية لشراء هذه الصورة!',
    alreadyOwned: 'تملك هذه الصورة بالفعل!',
    purchaseSuccess: 'تم شراء الصورة بنجاح! ✅',
    gifNotFound: 'لم يتم العثور على الصورة!',
    shopClosed: 'المتجر مغلق حالياً.',
    noGifsOwned: 'لا تملك أي صور حالياً.',
    gifEquipped: 'تم تجهيز الصورة بنجاح!',
    limitedTime: '⏰ عرض محدود الوقت!',
    comingSoon: '🔒 قريباً...'
  },

  // إعدادات الخصومات والعروض
  discounts: {
    enabled: true,
    weekendDiscount: 0.1,    // خصم 10% في نهاية الأسبوع
    bulkBuyDiscount: {       // خصم عند الشراء بالجملة
      threshold: 3,          // 3 صور أو أكثر
      discount: 0.15         // خصم 15%
    },
    vipDiscount: 0.2,        // خصم 20% للـ VIP
    newUserDiscount: 0.05    // خصم 5% للمستخدمين الجدد
  },

  // إعدادات المكافآت اليومية
  dailyRewards: {
    enabled: true,
    baseReward: 10,          // مكافأة أساسية
    streakMultiplier: 1.2,   // مضاعف الإنجاز المتتالي
    maxStreak: 7,            // أقصى إنجاز متتالي
    bonusGifChance: 0.05     // فرصة الحصول على صورة مجانية (5%)
  },


  
};

// دوال مساعدة للتعامل مع البيانات
const gifShopUtils = {
  
  // الحصول على صورة بالمعرف
  getGifById(id) {
    return gifShopData.gifs.find(gif => gif.id === id);
  },

  // الحصول على الصور بالفئة
  getGifsByCategory(category) {
    return gifShopData.gifs.filter(gif => gif.category === category);
  },

  // الحصول على الصور بالنادرية
  getGifsByRarity(rarity) {
    return gifShopData.gifs.filter(gif => gif.rarity === rarity);
  },

  // حساب السعر مع الخصومات
  calculatePrice(gifId, userId, isVip = false, isNewUser = false) {
    const gif = this.getGifById(gifId);
    if (!gif) return null;

    let price = gif.price;
    let appliedDiscounts = [];

    // خصم نهاية الأسبوع
    if (gifShopData.discounts.enabled) {
      const now = new Date();
      const isWeekend = now.getDay() === 5 || now.getDay() === 6; // الجمعة والسبت
      
      if (isWeekend && gifShopData.discounts.weekendDiscount > 0) {
        price *= (1 - gifShopData.discounts.weekendDiscount);
        appliedDiscounts.push(`خصم نهاية الأسبوع (${Math.round(gifShopData.discounts.weekendDiscount * 100)}%)`);
      }

      // خصم VIP
      if (isVip && gifShopData.discounts.vipDiscount > 0) {
        price *= (1 - gifShopData.discounts.vipDiscount);
        appliedDiscounts.push(`خصم VIP (${Math.round(gifShopData.discounts.vipDiscount * 100)}%)`);
      }

      // خصم المستخدم الجديد
      if (isNewUser && gifShopData.discounts.newUserDiscount > 0) {
        price *= (1 - gifShopData.discounts.newUserDiscount);
        appliedDiscounts.push(`خصم المستخدم الجديد (${Math.round(gifShopData.discounts.newUserDiscount * 100)}%)`);
      }
    }

    return {
      originalPrice: gif.price,
      finalPrice: Math.floor(price),
      appliedDiscounts
    };
  },

  // فحص إذا كانت الصورة متاحة
  isGifAvailable(gifId) {
    const gif = this.getGifById(gifId);
    if (!gif) return false;
    
    return gif.unlocked && !gif.limited;
  },

  // الحصول على مسار الصورة
  getGifPath(fileName) {
    return `./ggif/${fileName}`;
  },

  // تنسيق معلومات الصورة للعرض
  formatGifInfo(gif, userPoints = 0, isVip = false, isNewUser = false) {
    // التحقق من وجود البيانات المطلوبة
    if (!gif) {
      return null;
    }

    // التأكد من وجود gifShopData.rarityEmojis قبل الوصول إليه
    const rarityEmojis = gifShopData.rarityEmojis || {};
    const categoryEmojis = gifShopData.categoryEmojis || {};
    const rarityColors = gifShopData.rarityColors || {};

    const priceInfo = this.calculatePrice(gif.id, null, isVip, isNewUser);
    if (!priceInfo) {
      return {
        ...gif,
        displayPrice: gif.price,
        originalPrice: gif.price,
        discounted: false,
        appliedDiscounts: [],
        canAfford: userPoints >= gif.price,
        rarityEmoji: rarityEmojis[gif.rarity] || '',
        categoryEmoji: categoryEmojis[gif.category] || '',
        rarityColor: rarityColors[gif.rarity] || '#95A5A6'
      };
    }
    
    const canAfford = userPoints >= priceInfo.finalPrice;
    const rarityEmoji = rarityEmojis[gif.rarity] || '';
    const categoryEmoji = categoryEmojis[gif.category] || '';

    return {
      ...gif,
      displayPrice: priceInfo.finalPrice,
      originalPrice: priceInfo.originalPrice,
      discounted: priceInfo.finalPrice < priceInfo.originalPrice,
      appliedDiscounts: priceInfo.appliedDiscounts,
      canAfford,
      rarityEmoji,
      categoryEmoji,
      rarityColor: rarityColors[gif.rarity] || '#95A5A6'
    };
  },

  // إنشاء مجلد الصور إذا لم يكن موجوداً
  ensureGifDirectoryExists() {
    const fs = require('fs');
    const gifDir = './ggif';
    
    if (!fs.existsSync(gifDir)) {
      fs.mkdirSync(gifDir, { recursive: true });
      console.log('📁 تم إنشاء مجلد ./ggif للصور المتحركة');
    }
  },

  // فحص وجود جميع ملفات الصور
  validateGifFiles() {
    const fs = require('fs');
    const missingFiles = [];
    
    for (const gif of gifShopData.gifs) {
      const gifPath = this.getGifPath(gif.fileName);
      if (!fs.existsSync(gifPath)) {
        missingFiles.push(gif.fileName);
      }
    }
    
    if (missingFiles.length > 0) {
      console.warn('⚠️ ملفات GIF مفقودة:');
      missingFiles.forEach(file => console.warn(`   - ${file}`));
      console.warn('   ضع هذه الملفات في مجلد ./ggif/');
    } else {
      console.log('✅ جميع ملفات GIF موجودة!');
    }
    
    return missingFiles;
  },

  // الحصول على إحصائيات المتجر
  getShopStats() {
    const totalGifs = gifShopData.gifs.length;
    const rarityCount = {};
    const categoryCount = {};
    
    gifShopData.gifs.forEach(gif => {
      rarityCount[gif.rarity] = (rarityCount[gif.rarity] || 0) + 1;
      categoryCount[gif.category] = (categoryCount[gif.category] || 0) + 1;
    });
    
    return {
      totalGifs,
      rarityCount,
      categoryCount,
      averagePrice: Math.round(gifShopData.gifs.reduce((sum, gif) => sum + gif.price, 0) / totalGifs)
    };
  }
};

module.exports = {
  gifShopData,
  gifShopUtils
};