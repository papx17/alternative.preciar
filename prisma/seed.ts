import {
  AlertType,
  AuthProvider,
  ChatSenderRole,
  MissionActionType,
  PriceBadgeType,
  PriceReportStatus,
  PrismaClient,
  PromotionType,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();

const CATEGORY_IDS = {
  mercancia: '11111111-1111-4111-8111-111111111101',
  viveres: '11111111-1111-4111-8111-111111111102',
  servicios: '11111111-1111-4111-8111-111111111103',
  productos: '11111111-1111-4111-8111-111111111104',
  repuestos: '11111111-1111-4111-8111-111111111105',
  comida: '11111111-1111-4111-8111-111111111106',
} as const;

const USER_IDS = {
  laura: '22222222-2222-4222-8222-222222222201',
  carlos: '22222222-2222-4222-8222-222222222202',
  elena: '22222222-2222-4222-8222-222222222203',
  javier: '22222222-2222-4222-8222-222222222204',
  marta: '22222222-2222-4222-8222-222222222205',
} as const;

const BUSINESS_IDS = {
  ultramarinosElOlivo: '33333333-3333-4333-8333-333333333301',
  mercadoSanAnton: '33333333-3333-4333-8333-333333333302',
  tecnoHogar: '33333333-3333-4333-8333-333333333303',
  mercadonaChamberi: '33333333-3333-4333-8333-333333333304',
  carrefourHortaleza: '33333333-3333-4333-8333-333333333305',
  autoRepuestosSerrano: '33333333-3333-4333-8333-333333333306',
} as const;

const PRODUCT_IDS = {
  aceiteCarbonell: '44444444-4444-4444-8444-444444444401',
  sonyXm5: '44444444-4444-4444-8444-444444444402',
  detergenteAriel: '44444444-4444-4444-8444-444444444403',
  menuEjecutivo: '44444444-4444-4444-8444-444444444404',
  filtroBosch: '44444444-4444-4444-8444-444444444405',
  cambioAceite: '44444444-4444-4444-8444-444444444406',
} as const;

const REPORT_IDS = {
  carbonellMercadona: '55555555-5555-4555-8555-555555555501',
  carbonellCarrefour: '55555555-5555-4555-8555-555555555502',
  carbonellElOlivo: '55555555-5555-4555-8555-555555555503',
  sonyTecnoHogar: '55555555-5555-4555-8555-555555555504',
  sonyCarrefour: '55555555-5555-4555-8555-555555555505',
  arielCarrefour: '55555555-5555-4555-8555-555555555506',
  arielMercadona: '55555555-5555-4555-8555-555555555507',
  arielElOlivo: '55555555-5555-4555-8555-555555555508',
  menuSanAnton: '55555555-5555-4555-8555-555555555509',
  menuElOlivo: '55555555-5555-4555-8555-555555555510',
  filtroAutoSerrano: '55555555-5555-4555-8555-555555555511',
  filtroCarrefour: '55555555-5555-4555-8555-555555555512',
  servicioAutoSerrano: '55555555-5555-4555-8555-555555555513',
  servicioTecnoHogar: '55555555-5555-4555-8555-555555555514',
} as const;

const COMMENT_IDS = {
  carbonellCarlosRoot: '66666666-6666-4666-8666-666666666601',
  carbonellLauraReply: '66666666-6666-4666-8666-666666666602',
  carbonellMartaRoot: '66666666-6666-4666-8666-666666666603',
  carbonellJavierRoot: '66666666-6666-4666-8666-666666666604',
  sonyElenaRoot: '66666666-6666-4666-8666-666666666605',
  sonyCarlosReply: '66666666-6666-4666-8666-666666666606',
  arielJavierRoot: '66666666-6666-4666-8666-666666666607',
  menuLauraRoot: '66666666-6666-4666-8666-666666666608',
} as const;

const REVIEW_IDS = {
  elOlivoCarlos: '77777777-7777-4777-8777-777777777701',
  elOlivoLaura: '77777777-7777-4777-8777-777777777702',
  elOlivoMarta: '77777777-7777-4777-8777-777777777703',
  sanAntonLaura: '77777777-7777-4777-8777-777777777704',
  sanAntonJavier: '77777777-7777-4777-8777-777777777705',
  tecnoCarlos: '77777777-7777-4777-8777-777777777706',
  tecnoElena: '77777777-7777-4777-8777-777777777707',
  mercadonaLaura: '77777777-7777-4777-8777-777777777708',
  mercadonaMarta: '77777777-7777-4777-8777-777777777709',
  carrefourJavier: '77777777-7777-4777-8777-777777777710',
  carrefourElena: '77777777-7777-4777-8777-777777777711',
  autoSerranoCarlos: '77777777-7777-4777-8777-777777777712',
} as const;

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function seed(): Promise<void> {
  // 1. Canonical 6 Categories
  const categories = [
    {
      id: CATEGORY_IDS.mercancia,
      slug: 'mercancia',
      name: 'Mercancía',
      icon: 'inventory_2',
      sortOrder: 1,
    },
    {
      id: CATEGORY_IDS.viveres,
      slug: 'viveres',
      name: 'Víveres',
      icon: 'shopping_basket',
      sortOrder: 2,
    },
    {
      id: CATEGORY_IDS.servicios,
      slug: 'servicios',
      name: 'Servicios',
      icon: 'build',
      sortOrder: 3,
    },
    {
      id: CATEGORY_IDS.productos,
      slug: 'productos',
      name: 'Productos',
      icon: 'devices',
      sortOrder: 4,
    },
    {
      id: CATEGORY_IDS.repuestos,
      slug: 'repuestos',
      name: 'Repuestos',
      icon: 'settings',
      sortOrder: 5,
    },
    {
      id: CATEGORY_IDS.comida,
      slug: 'comida',
      name: 'Comida',
      icon: 'restaurant',
      sortOrder: 6,
    },
  ];

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        icon: category.icon,
        sortOrder: category.sortOrder,
      },
      create: category,
    });
  }

  // 2. Demo & Community Users (USD default, consistent Madrid city for immediate filters)
  const users = [
    {
      id: USER_IDS.laura,
      displayName: 'Laura M.',
      initials: 'LM',
      email: 'laura.demo@preciar.app',
      city: 'Madrid',
      neighborhood: 'Chamberí',
      role: UserRole.USER,
      level: 4,
      points: 1240,
      estimatedSaved: 312.0,
      locale: 'es',
      currencyCode: 'USD',
      isDemo: true,
    },
    {
      id: USER_IDS.carlos,
      displayName: 'Carlos R.',
      initials: 'CR',
      email: 'carlos.demo@preciar.app',
      city: 'Madrid',
      neighborhood: 'Centro',
      role: UserRole.USER,
      level: 3,
      points: 780,
      estimatedSaved: 185.5,
      locale: 'es',
      currencyCode: 'USD',
      isDemo: true,
    },
    {
      id: USER_IDS.elena,
      displayName: 'Elena V.',
      initials: 'EV',
      email: 'elena.demo@preciar.app',
      city: 'Madrid',
      neighborhood: 'Pío XII',
      role: UserRole.USER,
      level: 1,
      points: 120,
      estimatedSaved: 42.0,
      locale: 'es',
      currencyCode: 'USD',
      isDemo: true,
    },
    {
      id: USER_IDS.javier,
      displayName: 'Javier P.',
      initials: 'JP',
      email: 'javier.community@preciar.app',
      city: 'Madrid',
      neighborhood: 'Hortaleza',
      role: UserRole.USER,
      level: 2,
      points: 310,
      estimatedSaved: 95.0,
      locale: 'es',
      currencyCode: 'USD',
      isDemo: false,
    },
    {
      id: USER_IDS.marta,
      displayName: 'Marta S.',
      initials: 'MS',
      email: 'marta.community@preciar.app',
      city: 'Madrid',
      neighborhood: 'Chamberí',
      role: UserRole.USER,
      level: 2,
      points: 260,
      estimatedSaved: 78.25,
      locale: 'es',
      currencyCode: 'USD',
      isDemo: false,
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        displayName: user.displayName,
        initials: user.initials,
        email: user.email,
        city: user.city,
        neighborhood: user.neighborhood,
        role: user.role,
        level: user.level,
        points: user.points,
        estimatedSaved: user.estimatedSaved,
        locale: user.locale,
        currencyCode: user.currencyCode,
        isDemo: user.isDemo,
      },
      create: user,
    });
  }

  // Phase 3 AuthIdentity hooks for demo users
  for (const demoId of [USER_IDS.laura, USER_IDS.carlos, USER_IDS.elena]) {
    await prisma.authIdentity.upsert({
      where: {
        provider_providerUserId: {
          provider: AuthProvider.DEMO,
          providerUserId: demoId,
        },
      },
      update: { userId: demoId },
      create: {
        userId: demoId,
        provider: AuthProvider.DEMO,
        providerUserId: demoId,
      },
    });
  }

  // 3. Businesses
  const businesses = [
    {
      id: BUSINESS_IDS.ultramarinosElOlivo,
      name: 'Ultramarinos El Olivo',
      slug: 'ultramarinos-el-olivo',
      description: 'Tienda de barrio con productos frescos y precios diarios verificados.',
      categoryId: CATEGORY_IDS.viveres,
      city: 'Madrid',
      neighborhood: 'Chamberí',
      address: 'Calle de Santa Engracia 48',
      isOnline: false,
      isVerified: true,
      hasDelivery: true,
      freeDeliveryAlways: false,
      freeDeliveryThreshold: 25.0,
      deliveryFee: 2.5,
      responseTimeLabel: 'Chat activo',
      ownerId: USER_IDS.laura,
    },
    {
      id: BUSINESS_IDS.mercadoSanAnton,
      name: 'Mercado San Antón Express',
      slug: 'mercado-san-anton-express',
      description: 'Comida preparada y productos gourmet con envío rápido en centro.',
      categoryId: CATEGORY_IDS.comida,
      city: 'Madrid',
      neighborhood: 'Centro',
      address: 'Calle de Augusto Figueroa 24',
      isOnline: false,
      isVerified: true,
      hasDelivery: true,
      freeDeliveryAlways: true,
      freeDeliveryThreshold: null,
      deliveryFee: 0,
      responseTimeLabel: 'Respuesta 15 min',
      ownerId: null,
    },
    {
      id: BUSINESS_IDS.tecnoHogar,
      name: 'TecnoHogar Chamberí',
      slug: 'tecnohogar-chamberi',
      description: 'Electrónica de consumo, audio y pequeños electrodomésticos.',
      categoryId: CATEGORY_IDS.productos,
      city: 'Madrid',
      neighborhood: 'Chamberí',
      address: 'Calle de Bravo Murillo 112',
      isOnline: true,
      isVerified: true,
      hasDelivery: false,
      freeDeliveryAlways: false,
      freeDeliveryThreshold: null,
      deliveryFee: null,
      responseTimeLabel: 'Precios verificados',
      ownerId: null,
    },
    {
      id: BUSINESS_IDS.mercadonaChamberi,
      name: 'Mercadona Chamberí',
      slug: 'mercadona-chamberi',
      description: 'Supermercado de víveres, limpieza e higiene.',
      categoryId: CATEGORY_IDS.viveres,
      city: 'Madrid',
      neighborhood: 'Chamberí',
      address: 'Calle de Alonso Cano 62',
      isOnline: false,
      isVerified: true,
      hasDelivery: true,
      freeDeliveryAlways: false,
      freeDeliveryThreshold: 50.0,
      deliveryFee: 3.9,
      responseTimeLabel: 'Entrega en el día',
      ownerId: null,
    },
    {
      id: BUSINESS_IDS.carrefourHortaleza,
      name: 'Carrefour Hortaleza',
      slug: 'carrefour-hortaleza',
      description: 'Hipermercado con gran variedad en mercancía, hogar y electrónica.',
      categoryId: CATEGORY_IDS.mercancia,
      city: 'Madrid',
      neighborhood: 'Hortaleza',
      address: 'Gran Vía de Hortaleza 75',
      isOnline: true,
      isVerified: true,
      hasDelivery: true,
      freeDeliveryAlways: true,
      freeDeliveryThreshold: null,
      deliveryFee: 0,
      responseTimeLabel: 'Envío 24h',
      ownerId: null,
    },
    {
      id: BUSINESS_IDS.autoRepuestosSerrano,
      name: 'AutoRepuestos Serrano',
      slug: 'autorepuestos-serrano',
      description: 'Repuestos automotrices y servicio rápido de mantenimiento.',
      categoryId: CATEGORY_IDS.repuestos,
      city: 'Madrid',
      neighborhood: 'Centro',
      address: 'Calle de Serrano 180',
      isOnline: false,
      isVerified: true,
      hasDelivery: false,
      freeDeliveryAlways: false,
      freeDeliveryThreshold: null,
      deliveryFee: null,
      responseTimeLabel: 'Entrega en mostrador',
      ownerId: null,
    },
  ];

  // Assign Laura M. as owner of Ultramarinos El Olivo for Phase 2 B2B showcase
  businesses[0].ownerId = USER_IDS.laura;
  (businesses[0] as Record<string, unknown>).scheduleLabel = 'Lun–Sáb · 09:00 a 21:00';
  (businesses[0] as Record<string, unknown>).taxId = 'B87654321';
  (businesses[0] as Record<string, unknown>).allowsChat = true;
  (businesses[0] as Record<string, unknown>).radiusKm = 3;

  for (const business of businesses) {
    await prisma.business.upsert({
      where: { slug: business.slug },
      update: {
        name: business.name,
        description: business.description,
        categoryId: business.categoryId,
        city: business.city,
        neighborhood: business.neighborhood,
        address: business.address,
        isOnline: business.isOnline,
        isVerified: business.isVerified,
        hasDelivery: business.hasDelivery,
        freeDeliveryAlways: business.freeDeliveryAlways,
        freeDeliveryThreshold: business.freeDeliveryThreshold,
        deliveryFee: business.deliveryFee,
        responseTimeLabel: business.responseTimeLabel,
        ownerId: business.ownerId,
      },
      create: business,
    });
  }

  // 4. Products (one per canonical category)
  const products = [
    {
      id: PRODUCT_IDS.aceiteCarbonell,
      name: 'Aceite de oliva virgen extra Carbonell 1L',
      normalizedName: 'aceite de oliva virgen extra carbonell 1l',
      brand: 'Carbonell',
      barcode: '8410010200011',
      unitLabel: '1L',
      categoryId: CATEGORY_IDS.viveres,
    },
    {
      id: PRODUCT_IDS.sonyXm5,
      name: 'Auriculares inalámbricos Sony WH-1000XM5',
      normalizedName: 'auriculares inalambricos sony wh-1000xm5',
      brand: 'Sony',
      barcode: '4548736132580',
      unitLabel: '1 ud',
      categoryId: CATEGORY_IDS.productos,
    },
    {
      id: PRODUCT_IDS.detergenteAriel,
      name: 'Detergente líquido Ariel Original 45 lavados',
      normalizedName: 'detergente liquido ariel original 45 lavados',
      brand: 'Ariel',
      barcode: '8001090850010',
      unitLabel: '45 lavados',
      categoryId: CATEGORY_IDS.mercancia,
    },
    {
      id: PRODUCT_IDS.menuEjecutivo,
      name: 'Menú Ejecutivo Casero (2 platos + bebida)',
      normalizedName: 'menu ejecutivo casero 2 platos bebida',
      brand: 'Cocina Local',
      barcode: null,
      unitLabel: '1 menú',
      categoryId: CATEGORY_IDS.comida,
    },
    {
      id: PRODUCT_IDS.filtroBosch,
      name: 'Filtro de aceite Bosch P3314',
      normalizedName: 'filtro de aceite bosch p3314',
      brand: 'Bosch',
      barcode: '3165143173145',
      unitLabel: '1 ud',
      categoryId: CATEGORY_IDS.repuestos,
    },
    {
      id: PRODUCT_IDS.cambioAceite,
      name: 'Cambio de aceite y revisión 15 puntos',
      normalizedName: 'cambio de aceite y revision 15 puntos',
      brand: 'Taller Express',
      barcode: null,
      unitLabel: 'Servicio',
      categoryId: CATEGORY_IDS.servicios,
    },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { id: product.id },
      update: {
        name: product.name,
        normalizedName: product.normalizedName,
        brand: product.brand,
        barcode: product.barcode,
        unitLabel: product.unitLabel,
        categoryId: product.categoryId,
      },
      create: product,
    });
  }

  // 5. Multi-store PriceReports (USD)
  const priceReports = [
    {
      id: REPORT_IDS.carbonellMercadona,
      productId: PRODUCT_IDS.aceiteCarbonell,
      businessId: BUSINESS_IDS.mercadonaChamberi,
      authorId: USER_IDS.laura,
      price: 6.45,
      previousPrice: 8.9,
      currencyCode: 'USD',
      discountPercent: 28,
      notes: 'Quedan varias botellas en el pasillo 4, sin necesidad de tarjeta de socio.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.VERIFIED,
      createdAt: hoursAgo(1),
    },
    {
      id: REPORT_IDS.carbonellCarrefour,
      productId: PRODUCT_IDS.aceiteCarbonell,
      businessId: BUSINESS_IDS.carrefourHortaleza,
      authorId: USER_IDS.carlos,
      price: 6.95,
      previousPrice: 8.9,
      currencyCode: 'USD',
      discountPercent: 22,
      notes: 'Disponible en oferta semanal de despensa.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      createdAt: hoursAgo(4),
    },
    {
      id: REPORT_IDS.carbonellElOlivo,
      productId: PRODUCT_IDS.aceiteCarbonell,
      businessId: BUSINESS_IDS.ultramarinosElOlivo,
      authorId: USER_IDS.marta,
      price: 7.4,
      previousPrice: 8.5,
      currencyCode: 'USD',
      discountPercent: 13,
      notes: 'Stock fresco recién llegado.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      createdAt: hoursAgo(8),
    },
    {
      id: REPORT_IDS.sonyTecnoHogar,
      productId: PRODUCT_IDS.sonyXm5,
      businessId: BUSINESS_IDS.tecnoHogar,
      authorId: USER_IDS.carlos,
      price: 269.0,
      previousPrice: 349.0,
      currencyCode: 'USD',
      discountPercent: 23,
      notes: 'Color negro y plata en tienda, garantía oficial 3 años.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.LOWEST,
      createdAt: hoursAgo(2),
    },
    {
      id: REPORT_IDS.sonyCarrefour,
      productId: PRODUCT_IDS.sonyXm5,
      businessId: BUSINESS_IDS.carrefourHortaleza,
      authorId: USER_IDS.elena,
      price: 284.0,
      previousPrice: 349.0,
      currencyCode: 'USD',
      discountPercent: 19,
      notes: 'Precio en web y recogida en tienda.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      createdAt: hoursAgo(10),
    },
    {
      id: REPORT_IDS.arielCarrefour,
      productId: PRODUCT_IDS.detergenteAriel,
      businessId: BUSINESS_IDS.carrefourHortaleza,
      authorId: USER_IDS.javier,
      price: 9.25,
      previousPrice: 13.5,
      currencyCode: 'USD',
      discountPercent: 31,
      notes: 'Oferta relámpago de fin de semana hasta agotar existencias.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.ENDS_TODAY,
      expiresAt: hoursFromNow(12),
      createdAt: hoursAgo(3),
    },
    {
      id: REPORT_IDS.arielMercadona,
      productId: PRODUCT_IDS.detergenteAriel,
      businessId: BUSINESS_IDS.mercadonaChamberi,
      authorId: USER_IDS.laura,
      price: 10.4,
      previousPrice: 13.5,
      currencyCode: 'USD',
      discountPercent: 23,
      notes: 'Envase formato ahorro disponible.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      createdAt: hoursAgo(11),
    },
    {
      id: REPORT_IDS.arielElOlivo,
      productId: PRODUCT_IDS.detergenteAriel,
      businessId: BUSINESS_IDS.ultramarinosElOlivo,
      authorId: USER_IDS.marta,
      price: 10.95,
      previousPrice: 12.9,
      currencyCode: 'USD',
      discountPercent: 15,
      notes: 'Incluye entrega local en compras mayores a $25.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      createdAt: hoursAgo(16),
    },
    {
      id: REPORT_IDS.menuSanAnton,
      productId: PRODUCT_IDS.menuEjecutivo,
      businessId: BUSINESS_IDS.mercadoSanAnton,
      authorId: USER_IDS.elena,
      price: 11.5,
      previousPrice: 14.0,
      currencyCode: 'USD',
      discountPercent: 18,
      notes: 'Menú diario de lunes a viernes de 13:00 a 16:00.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.LOWEST,
      createdAt: hoursAgo(5),
    },
    {
      id: REPORT_IDS.menuElOlivo,
      productId: PRODUCT_IDS.menuEjecutivo,
      businessId: BUSINESS_IDS.ultramarinosElOlivo,
      authorId: USER_IDS.laura,
      price: 13.0,
      previousPrice: 14.5,
      currencyCode: 'USD',
      discountPercent: 10,
      notes: 'Opción para llevar lista en 10 minutos.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      createdAt: hoursAgo(18),
    },
    {
      id: REPORT_IDS.filtroAutoSerrano,
      productId: PRODUCT_IDS.filtroBosch,
      businessId: BUSINESS_IDS.autoRepuestosSerrano,
      authorId: USER_IDS.carlos,
      price: 12.8,
      previousPrice: 16.5,
      currencyCode: 'USD',
      discountPercent: 22,
      notes: 'Original Bosch en caja sellada, entrega inmediata en mostrador.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.VERIFIED,
      createdAt: hoursAgo(6),
    },
    {
      id: REPORT_IDS.filtroCarrefour,
      productId: PRODUCT_IDS.filtroBosch,
      businessId: BUSINESS_IDS.carrefourHortaleza,
      authorId: USER_IDS.javier,
      price: 14.9,
      previousPrice: 16.5,
      currencyCode: 'USD',
      discountPercent: 10,
      notes: 'Sección automóvil pasillo 12.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      createdAt: hoursAgo(20),
    },
    {
      id: REPORT_IDS.servicioAutoSerrano,
      productId: PRODUCT_IDS.cambioAceite,
      businessId: BUSINESS_IDS.autoRepuestosSerrano,
      authorId: USER_IDS.javier,
      price: 39.9,
      previousPrice: 55.0,
      currencyCode: 'USD',
      discountPercent: 27,
      notes: 'Incluye aceite sintético 5W30 y revisión de filtros.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.LOWEST,
      createdAt: hoursAgo(7),
    },
    {
      id: REPORT_IDS.servicioTecnoHogar,
      productId: PRODUCT_IDS.cambioAceite,
      businessId: BUSINESS_IDS.tecnoHogar,
      authorId: USER_IDS.marta,
      price: 49.0,
      previousPrice: 55.0,
      currencyCode: 'USD',
      discountPercent: 11,
      notes: 'Convenio con taller asociado de la zona.',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      createdAt: hoursAgo(22),
    },
  ];

  for (const report of priceReports) {
    await prisma.priceReport.upsert({
      where: { id: report.id },
      update: {
        productId: report.productId,
        businessId: report.businessId,
        authorId: report.authorId,
        price: report.price,
        previousPrice: report.previousPrice,
        currencyCode: report.currencyCode,
        discountPercent: report.discountPercent,
        notes: report.notes,
        status: report.status,
        badgeType: report.badgeType,
        expiresAt: report.expiresAt ?? null,
      },
      create: report,
    });
  }

  // 6. PriceConfirmations (>= 3 on VERIFIED reports)
  const confirmations: Array<{ priceReportId: string; userId: string }> = [
    // Carbonell at Mercadona (VERIFIED -> 4 confirmations; Laura left free to toggle)
    { priceReportId: REPORT_IDS.carbonellMercadona, userId: USER_IDS.carlos },
    { priceReportId: REPORT_IDS.carbonellMercadona, userId: USER_IDS.elena },
    { priceReportId: REPORT_IDS.carbonellMercadona, userId: USER_IDS.javier },
    { priceReportId: REPORT_IDS.carbonellMercadona, userId: USER_IDS.marta },
    // Bosch Filter at AutoRepuestos Serrano (VERIFIED -> 3 confirmations)
    { priceReportId: REPORT_IDS.filtroAutoSerrano, userId: USER_IDS.laura },
    { priceReportId: REPORT_IDS.filtroAutoSerrano, userId: USER_IDS.javier },
    { priceReportId: REPORT_IDS.filtroAutoSerrano, userId: USER_IDS.marta },
    // Sony XM5 at TecnoHogar (2 confirmations)
    { priceReportId: REPORT_IDS.sonyTecnoHogar, userId: USER_IDS.laura },
    { priceReportId: REPORT_IDS.sonyTecnoHogar, userId: USER_IDS.elena },
    // Ariel at Carrefour (2 confirmations)
    { priceReportId: REPORT_IDS.arielCarrefour, userId: USER_IDS.carlos },
    { priceReportId: REPORT_IDS.arielCarrefour, userId: USER_IDS.marta },
    // Menu at San Anton (1 confirmation)
    { priceReportId: REPORT_IDS.menuSanAnton, userId: USER_IDS.laura },
  ];

  for (const confirmation of confirmations) {
    await prisma.priceConfirmation.upsert({
      where: {
        priceReportId_userId: {
          priceReportId: confirmation.priceReportId,
          userId: confirmation.userId,
        },
      },
      update: {},
      create: confirmation,
    });
  }

  // 7. SavedPriceReports
  const savedReports: Array<{ priceReportId: string; userId: string }> = [
    { priceReportId: REPORT_IDS.sonyTecnoHogar, userId: USER_IDS.laura },
    { priceReportId: REPORT_IDS.arielCarrefour, userId: USER_IDS.laura },
    { priceReportId: REPORT_IDS.menuSanAnton, userId: USER_IDS.laura },
    { priceReportId: REPORT_IDS.carbonellMercadona, userId: USER_IDS.carlos },
  ];

  for (const saved of savedReports) {
    await prisma.savedPriceReport.upsert({
      where: {
        priceReportId_userId: {
          priceReportId: saved.priceReportId,
          userId: saved.userId,
        },
      },
      update: {},
      create: saved,
    });
  }

  // 8. Nested Comments (root comments first, then replies)
  const rootComments = [
    {
      id: COMMENT_IDS.carbonellCarlosRoot,
      priceReportId: REPORT_IDS.carbonellMercadona,
      authorId: USER_IDS.carlos,
      parentId: null,
      body: 'Acabo de pasar por el local de Chamberí y quedan bastantes botellas en el pasillo 4. No hace falta tarjeta de socio.',
      createdAt: hoursAgo(0.9),
    },
    {
      id: COMMENT_IDS.carbonellMartaRoot,
      priceReportId: REPORT_IDS.carbonellMercadona,
      authorId: USER_IDS.marta,
      parentId: null,
      body: 'Confirmado hoy a primera hora, el precio en caja coincide exacto.',
      createdAt: hoursAgo(0.6),
    },
    {
      id: COMMENT_IDS.carbonellJavierRoot,
      priceReportId: REPORT_IDS.carbonellMercadona,
      authorId: USER_IDS.javier,
      parentId: null,
      body: 'Excelente ahorro comparado con los supermercados de la zona.',
      createdAt: hoursAgo(0.4),
    },
    {
      id: COMMENT_IDS.sonyElenaRoot,
      priceReportId: REPORT_IDS.sonyTecnoHogar,
      authorId: USER_IDS.elena,
      parentId: null,
      body: '¿Incluyen el estuche rígido original y cable USB-C?',
      createdAt: hoursAgo(1.5),
    },
    {
      id: COMMENT_IDS.arielJavierRoot,
      priceReportId: REPORT_IDS.arielCarrefour,
      authorId: USER_IDS.javier,
      parentId: null,
      body: 'Quedan unas 10 unidades en la cabecera del pasillo central.',
      createdAt: hoursAgo(2.2),
    },
    {
      id: COMMENT_IDS.menuLauraRoot,
      priceReportId: REPORT_IDS.menuSanAnton,
      authorId: USER_IDS.laura,
      parentId: null,
      body: 'Muy buena porción y el envío llegó en menos de 20 minutos.',
      createdAt: hoursAgo(4.0),
    },
  ];

  for (const comment of rootComments) {
    await prisma.comment.upsert({
      where: { id: comment.id },
      update: {
        priceReportId: comment.priceReportId,
        authorId: comment.authorId,
        parentId: comment.parentId,
        body: comment.body,
      },
      create: comment,
    });
  }

  const replyComments = [
    {
      id: COMMENT_IDS.carbonellLauraReply,
      priceReportId: REPORT_IDS.carbonellMercadona,
      authorId: USER_IDS.laura,
      parentId: COMMENT_IDS.carbonellCarlosRoot,
      body: '¡Genial! Gracias por confirmar que sigue habiendo stock.',
      createdAt: hoursAgo(0.8),
    },
    {
      id: COMMENT_IDS.sonyCarlosReply,
      priceReportId: REPORT_IDS.sonyTecnoHogar,
      authorId: USER_IDS.carlos,
      parentId: COMMENT_IDS.sonyElenaRoot,
      body: 'Sí, viene la caja sellada de fábrica con estuche, cable de audio y USB-C.',
      createdAt: hoursAgo(1.2),
    },
  ];

  for (const reply of replyComments) {
    await prisma.comment.upsert({
      where: { id: reply.id },
      update: {
        priceReportId: reply.priceReportId,
        authorId: reply.authorId,
        parentId: reply.parentId,
        body: reply.body,
      },
      create: reply,
    });
  }

  // 9. CommentLikes
  const commentLikes: Array<{ commentId: string; userId: string }> = [
    { commentId: COMMENT_IDS.carbonellCarlosRoot, userId: USER_IDS.laura },
    { commentId: COMMENT_IDS.carbonellCarlosRoot, userId: USER_IDS.marta },
    { commentId: COMMENT_IDS.carbonellLauraReply, userId: USER_IDS.carlos },
    { commentId: COMMENT_IDS.sonyCarlosReply, userId: USER_IDS.elena },
    { commentId: COMMENT_IDS.menuLauraRoot, userId: USER_IDS.elena },
  ];

  for (const like of commentLikes) {
    await prisma.commentLike.upsert({
      where: {
        commentId_userId: {
          commentId: like.commentId,
          userId: like.userId,
        },
      },
      update: {},
      create: like,
    });
  }

  // 10. BusinessReviews across all 6 businesses
  const reviews = [
    {
      id: REVIEW_IDS.elOlivoCarlos,
      businessId: BUSINESS_IDS.ultramarinosElOlivo,
      authorId: USER_IDS.carlos,
      rating: 5,
      comment: 'Precios siempre actualizados y atención impecable en mostrador.',
      isVerifiedPurchase: true,
      createdAt: hoursAgo(48),
    },
    {
      id: REVIEW_IDS.elOlivoLaura,
      businessId: BUSINESS_IDS.ultramarinosElOlivo,
      authorId: USER_IDS.laura,
      rating: 5,
      comment: 'Productos de calidad y envío puntual en Chamberí.',
      isVerifiedPurchase: true,
      createdAt: hoursAgo(24),
    },
    {
      id: REVIEW_IDS.elOlivoMarta,
      businessId: BUSINESS_IDS.ultramarinosElOlivo,
      authorId: USER_IDS.marta,
      rating: 5,
      comment: 'Muy buena relación calidad-precio en víveres básicos.',
      isVerifiedPurchase: false,
      createdAt: hoursAgo(12),
    },
    {
      id: REVIEW_IDS.sanAntonLaura,
      businessId: BUSINESS_IDS.mercadoSanAnton,
      authorId: USER_IDS.laura,
      rating: 5,
      comment: 'Delivery gratis siempre y comida casera recién hecha.',
      isVerifiedPurchase: true,
      createdAt: hoursAgo(36),
    },
    {
      id: REVIEW_IDS.sanAntonJavier,
      businessId: BUSINESS_IDS.mercadoSanAnton,
      authorId: USER_IDS.javier,
      rating: 4,
      comment: 'Rápido y bien empaquetado, repetiré seguro.',
      isVerifiedPurchase: true,
      createdAt: hoursAgo(15),
    },
    {
      id: REVIEW_IDS.tecnoCarlos,
      businessId: BUSINESS_IDS.tecnoHogar,
      authorId: USER_IDS.carlos,
      rating: 5,
      comment: 'Excelentes ofertas en audio y electrónica, stock real.',
      isVerifiedPurchase: true,
      createdAt: hoursAgo(30),
    },
    {
      id: REVIEW_IDS.tecnoElena,
      businessId: BUSINESS_IDS.tecnoHogar,
      authorId: USER_IDS.elena,
      rating: 4,
      comment: 'Buena asesoría técnica al recoger en tienda.',
      isVerifiedPurchase: false,
      createdAt: hoursAgo(14),
    },
    {
      id: REVIEW_IDS.mercadonaLaura,
      businessId: BUSINESS_IDS.mercadonaChamberi,
      authorId: USER_IDS.laura,
      rating: 5,
      comment: 'Siempre encuentro los mejores precios en aceite y básicos.',
      isVerifiedPurchase: true,
      createdAt: hoursAgo(40),
    },
    {
      id: REVIEW_IDS.mercadonaMarta,
      businessId: BUSINESS_IDS.mercadonaChamberi,
      authorId: USER_IDS.marta,
      rating: 4,
      comment: 'Cajas rápidas y pasillos bien surtidos.',
      isVerifiedPurchase: true,
      createdAt: hoursAgo(20),
    },
    {
      id: REVIEW_IDS.carrefourJavier,
      businessId: BUSINESS_IDS.carrefourHortaleza,
      authorId: USER_IDS.javier,
      rating: 4,
      comment: 'Ofertas de fin de semana muy competitivas en limpieza.',
      isVerifiedPurchase: true,
      createdAt: hoursAgo(28),
    },
    {
      id: REVIEW_IDS.carrefourElena,
      businessId: BUSINESS_IDS.carrefourHortaleza,
      authorId: USER_IDS.elena,
      rating: 4,
      comment: 'Envío 24h sin problemas.',
      isVerifiedPurchase: false,
      createdAt: hoursAgo(10),
    },
    {
      id: REVIEW_IDS.autoSerranoCarlos,
      businessId: BUSINESS_IDS.autoRepuestosSerrano,
      authorId: USER_IDS.carlos,
      rating: 5,
      comment: 'Repuestos originales Bosch más baratos que en línea.',
      isVerifiedPurchase: true,
      createdAt: hoursAgo(18),
    },
  ];

  for (const review of reviews) {
    await prisma.businessReview.upsert({
      where: { id: review.id },
      update: {
        businessId: review.businessId,
        authorId: review.authorId,
        rating: review.rating,
        comment: review.comment,
        isVerifiedPurchase: review.isVerifiedPurchase,
      },
      create: review,
    });
  }

  // 11. Phase 2 Seed Data (Alerts, Favorite Businesses, Promotions/Raffles, Missions, Chat)
  await prisma.user.update({
    where: { id: USER_IDS.laura },
    data: { streakDays: 5 },
  });

  const phase2Alerts = [
    {
      id: '88888888-8888-4888-8888-888888888801',
      userId: USER_IDS.laura,
      productId: PRODUCT_IDS.aceiteCarbonell,
      productName: 'Aceite de oliva virgen extra Carbonell 1L',
      businessId: BUSINESS_IDS.mercadonaChamberi,
      alertType: AlertType.PRICE_DROP,
      targetPrice: 6.8,
      currentPrice: 6.45,
      statusText: 'Bajó a $6.45 en Mercadona Chamberí (tu objetivo: $6.80).',
      isActive: true,
    },
    {
      id: '88888888-8888-4888-8888-888888888802',
      userId: USER_IDS.laura,
      productId: PRODUCT_IDS.sonyXm5,
      productName: 'Auriculares inalámbricos Sony WH-1000XM5',
      businessId: BUSINESS_IDS.tecnoHogar,
      alertType: AlertType.STOCK,
      targetPrice: null,
      currentPrice: 269.0,
      statusText: 'Sofía G. avisó que quedan 6 unidades en TecnoHogar Chamberí a $269.00.',
      isActive: true,
    },
    {
      id: '88888888-8888-4888-8888-888888888803',
      userId: USER_IDS.laura,
      productId: PRODUCT_IDS.detergenteAriel,
      productName: 'Detergente líquido Ariel 45 lavados',
      businessId: BUSINESS_IDS.carrefourHortaleza,
      alertType: AlertType.STOCK,
      targetPrice: null,
      currentPrice: 9.25,
      statusText: 'Oferta $9.25 en Carrefour Hortaleza vence hoy.',
      isActive: false,
    },
  ];

  for (const alert of phase2Alerts) {
    await prisma.priceAlert.upsert({
      where: { id: alert.id },
      update: {
        productName: alert.productName,
        alertType: alert.alertType,
        targetPrice: alert.targetPrice,
        currentPrice: alert.currentPrice,
        statusText: alert.statusText,
        isActive: alert.isActive,
      },
      create: alert,
    });
  }

  const favoriteStores = [
    {
      userId: USER_IDS.laura,
      businessId: BUSINESS_IDS.ultramarinosElOlivo,
      notifyOffers: true,
      notifyStockRaffles: true,
    },
    {
      userId: USER_IDS.laura,
      businessId: BUSINESS_IDS.mercadoSanAnton,
      notifyOffers: true,
      notifyStockRaffles: false,
    },
  ];

  for (const fav of favoriteStores) {
    await prisma.favoriteBusiness.upsert({
      where: {
        userId_businessId: {
          userId: fav.userId,
          businessId: fav.businessId,
        },
      },
      update: {
        notifyOffers: fav.notifyOffers,
        notifyStockRaffles: fav.notifyStockRaffles,
      },
      create: fav,
    });
  }

  const promotions = [
    {
      id: '99999999-9999-4999-8999-999999999901',
      businessId: BUSINESS_IDS.ultramarinosElOlivo,
      title: 'Pack Despensa Familiar',
      description: 'Aceite Carbonell 1L + Detergente Ariel 45 lavados en Ultramarinos El Olivo.',
      promoType: PromotionType.COMBO,
      originalPrice: 15.7,
      finalPrice: 13.9,
      discountPercent: 11,
      rafflePrize: 'Rifa Cesta Gourmet (compra mín. $25.00)',
      raffleTicketLabel: '+1 boleto rifa',
      isActive: true,
      productIds: [PRODUCT_IDS.aceiteCarbonell, PRODUCT_IDS.detergenteAriel],
    },
    {
      id: '99999999-9999-4999-8999-999999999902',
      businessId: BUSINESS_IDS.tecnoHogar,
      title: 'Pack Audio + Hogar',
      description: 'Auriculares Sony WH-1000XM5 con envío asegurado en 24h.',
      promoType: PromotionType.DISCOUNT,
      originalPrice: 329.0,
      finalPrice: 269.0,
      discountPercent: 18,
      rafflePrize: null,
      raffleTicketLabel: null,
      isActive: true,
      productIds: [PRODUCT_IDS.sonyXm5],
    },
  ];

  for (const promo of promotions) {
    const { productIds, ...promoData } = promo;
    await prisma.promotion.upsert({
      where: { id: promoData.id },
      update: promoData,
      create: promoData,
    });
    for (const productId of productIds) {
      await prisma.promotionItem.upsert({
        where: {
          promotionId_productId: {
            promotionId: promoData.id,
            productId,
          },
        },
        update: {},
        create: {
          promotionId: promoData.id,
          productId,
          quantity: 1,
        },
      });
    }
  }

  const missions = [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
      slug: 'primer-precio-dia',
      title: 'Primer precio del día',
      description: 'Publica 1 precio hoy con foto del ticket.',
      pointsReward: 50,
      targetCount: 1,
      actionType: MissionActionType.PUBLISH_PRICE,
      actionRoute: '/publish',
      sortOrder: 1,
    },
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02',
      slug: 'explorador-barrio',
      title: 'Explorador de barrio',
      description: 'Publica precios en 3 supermercados distintos.',
      pointsReward: 120,
      targetCount: 3,
      actionType: MissionActionType.DISTINCT_STORES,
      actionRoute: '/publish',
      sortOrder: 2,
    },
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03',
      slug: 'verificador-comunitario',
      title: 'Verificador comunitario',
      description: 'Confirma 5 precios publicados por otros usuarios.',
      pointsReward: 80,
      targetCount: 5,
      actionType: MissionActionType.CONFIRM_PRICES,
      actionRoute: '/(tabs)',
      sortOrder: 3,
    },
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa04',
      slug: 'voz-util-comentarios',
      title: 'Voz útil en comentarios',
      description: 'Responde a 3 dudas de stock en publicaciones.',
      pointsReward: 60,
      targetCount: 3,
      actionType: MissionActionType.REPLY_COMMENTS,
      actionRoute: '/(tabs)',
      sortOrder: 4,
    },
  ];

  for (const m of missions) {
    await prisma.mission.upsert({
      where: { slug: m.slug },
      update: m,
      create: m,
    });
  }

  await prisma.userMission.upsert({
    where: {
      userId_missionId: {
        userId: USER_IDS.laura,
        missionId: missions[0].id,
      },
    },
    update: {},
    create: {
      userId: USER_IDS.laura,
      missionId: missions[0].id,
      progress: 1,
      completedAt: hoursAgo(2),
    },
  });
  await prisma.userMission.upsert({
    where: {
      userId_missionId: {
        userId: USER_IDS.laura,
        missionId: missions[1].id,
      },
    },
    update: {},
    create: {
      userId: USER_IDS.laura,
      missionId: missions[1].id,
      progress: 2,
    },
  });

  const chatConvId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01';
  await prisma.chatConversation.upsert({
    where: {
      businessId_customerId: {
        businessId: BUSINESS_IDS.ultramarinosElOlivo,
        customerId: USER_IDS.carlos,
      },
    },
    update: {},
    create: {
      id: chatConvId,
      businessId: BUSINESS_IDS.ultramarinosElOlivo,
      customerId: USER_IDS.carlos,
      productId: PRODUCT_IDS.aceiteCarbonell,
      lastMessageAt: hoursAgo(0.2),
    },
  });

  const chatMessages = [
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc01',
      conversationId: chatConvId,
      senderId: USER_IDS.carlos,
      senderRole: ChatSenderRole.CUSTOMER,
      body: 'Hola, ¿tenéis aceite Carbonell hoy? ¿Entra en el delivery gratis desde $25?',
      isRead: true,
      createdAt: hoursAgo(0.5),
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc02',
      conversationId: chatConvId,
      senderId: USER_IDS.laura,
      senderRole: ChatSenderRole.BUSINESS,
      body: '¡Sí! Quedan unidades disponibles y entra en delivery gratis hoy mismo.',
      isRead: true,
      createdAt: hoursAgo(0.3),
    },
  ];
  for (const msg of chatMessages) {
    await prisma.chatMessage.upsert({
      where: { id: msg.id },
      update: {},
      create: msg,
    });
  }

  // 12. Transactional Count & Rating Reconciliation Pass
  await prisma.$transaction(async (tx) => {
    const allComments = await tx.comment.findMany({ select: { id: true } });
    for (const c of allComments) {
      const likesCount = await tx.commentLike.count({
        where: { commentId: c.id },
      });
      await tx.comment.update({
        where: { id: c.id },
        data: { likesCount },
      });
    }

    const allReports = await tx.priceReport.findMany({ select: { id: true } });
    for (const r of allReports) {
      const [confirmationsCount, commentsCount] = await Promise.all([
        tx.priceConfirmation.count({ where: { priceReportId: r.id } }),
        tx.comment.count({ where: { priceReportId: r.id } }),
      ]);
      await tx.priceReport.update({
        where: { id: r.id },
        data: { confirmationsCount, commentsCount },
      });
    }

    const allBusinesses = await tx.business.findMany({ select: { id: true } });
    for (const b of allBusinesses) {
      const agg = await tx.businessReview.aggregate({
        where: { businessId: b.id },
        _count: { id: true },
        _avg: { rating: true },
      });
      const reviewCount = agg._count.id;
      const ratingAvg = agg._avg.rating ? Number(agg._avg.rating.toFixed(2)) : 0;
      await tx.business.update({
        where: { id: b.id },
        data: { reviewCount, ratingAvg },
      });
    }
  });

  console.log('Preciar seed completed successfully (idempotent + reconciled).');
}

seed()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
