const translations = {
  en: {
    'nav.terms': 'Terms of Service',
    'nav.privacy': 'Privacy Policy',
    'hero.description': 'A Discord bot for server configuration — reaction roles, welcome system, recurring GvG events, WoW Forever auction alerts, and per-server language support.',
    'hero.cta': 'Add to Discord',
    'features.roles.title': 'Reaction Roles',
    'features.roles.desc': 'Let members pick their own roles by reacting to a panel with emojis.',
    'features.welcome.title': 'Welcome System',
    'features.welcome.desc': 'Greet new members with custom messages, banners, and embed colors.',
    'features.gvg.title': 'GvG Events',
    'features.gvg.desc': 'Recurring events with one-click job sign-ups, live rosters, and automatic reminders.',
    'features.auction.title': 'Auction Alerts',
    'features.auction.desc': 'Members keep a WoW Forever wishlist and get pinged when an item drops to their price.',
    'features.lang.title': 'Multi-language',
    'features.lang.desc': 'Switch between Spanish and English on a per-server basis.',
    'commands.title': 'Commands',
    'commands.note': 'All commands require <strong>Administrator</strong> permissions, except <code>/help</code> and <code>/wowlist</code>. Use <code>/command</code> (slash) or <code>!command</code> (prefix).',
    'commands.roles': 'Roles',
    'commands.welcome': 'Welcome',
    'commands.gvg': 'GvG Events',
    'commands.wow': 'WoW Forever',
    'commands.general': 'General',
    'commands.thCommand': 'Command',
    'commands.thDesc': 'Description',
    'cmd.setup': 'Create predefined roles and voice channels',
    'cmd.link': 'Link an emoji to a role for the reaction panel',
    'cmd.unlink': 'Remove an emoji-role link',
    'cmd.panel': 'Generate the reaction role selection panel',
    'cmd.welcomeChannel': 'Set the welcome channel',
    'cmd.welcomeMessage': 'Set welcome message (<code>{user}</code> to mention)',
    'cmd.welcomeImage': 'Set welcome banner image',
    'cmd.welcomeColor': 'Set welcome embed color',
    'cmd.welcomeView': 'Show current welcome configuration',
    'cmd.welcomeTest': 'Simulate a new member entry',
    'cmd.welcomeReset': 'Clear all welcome configuration',
    'cmd.gvgSetup': 'Configure the recurring GvG schedule',
    'cmd.gvgConfig': 'Show the current GvG schedule',
    'cmd.gvgCreate': 'Create and post a one-off event',
    'cmd.gvgList': 'List upcoming events with their IDs',
    'cmd.gvgCancel': 'Cancel an upcoming event',
    'cmd.gvgEmoji': 'Override the emoji shown for a job',
    'cmd.gvgReset': 'Delete the recurring schedule',
    'cmd.wowlistConfig': 'Choose your auction house',
    'cmd.wowlistAdd': 'Get alerted when an item drops to your price, e.g. <code>/wowlist add 2589 12g 50s</code>. The ID is in the Wowhead URL (<code>item=2589</code>).',
    'cmd.wowlistRemove': 'Remove an item from your wishlist',
    'cmd.wowlistList': 'Show your wishlist and auction house',
    'cmd.wowlistReset': 'Delete your auction profile and whole wishlist',
    'cmd.wowlistChannel': '(Admin) Channel where price alerts are posted',
    'cmd.wowlistTest': '(Admin) Post a sample alert in the alerts channel',
    'cmd.language': 'Change bot language per server',
    'cmd.help': 'Show the help panel',
    'legal.title': 'Legal',
    'footer': 'BotHada &mdash; Discord Server Configuration Bot',
    'footer.disclaimer': 'World of Warcraft and Blizzard Entertainment are trademarks of Blizzard Entertainment, Inc. BotHada is not affiliated with or endorsed by Blizzard.',
  },
  es: {
    'nav.terms': 'Términos de Servicio',
    'nav.privacy': 'Política de Privacidad',
    'hero.description': 'Un bot de Discord para configuración de servidores — roles por reacción, sistema de bienvenida, eventos de GvG recurrentes, alertas de subasta de WoW Forever y soporte multilenguaje.',
    'hero.cta': 'Añadir a Discord',
    'features.roles.title': 'Roles por Reacción',
    'features.roles.desc': 'Permite a los miembros elegir sus roles reaccionando a un panel con emojis.',
    'features.welcome.title': 'Sistema de Bienvenida',
    'features.welcome.desc': 'Recibe a nuevos miembros con mensajes personalizados, banners y colores de embed.',
    'features.gvg.title': 'Eventos de GvG',
    'features.gvg.desc': 'Eventos recurrentes con inscripción por job en un clic, listas en vivo y recordatorios automáticos.',
    'features.auction.title': 'Alertas de Subasta',
    'features.auction.desc': 'Los miembros arman su wishlist de WoW Forever y reciben un aviso cuando un ítem baja a su precio.',
    'features.lang.title': 'Multilenguaje',
    'features.lang.desc': 'Cambia entre español e inglés por servidor.',
    'commands.title': 'Comandos',
    'commands.note': 'Todos los comandos requieren permisos de <strong>Administrador</strong>, excepto <code>/help</code> y <code>/wowlist</code>. Usa <code>/comando</code> (slash) o <code>!comando</code> (prefijo).',
    'commands.roles': 'Roles',
    'commands.welcome': 'Bienvenida',
    'commands.gvg': 'Eventos de GvG',
    'commands.wow': 'WoW Forever',
    'commands.general': 'General',
    'commands.thCommand': 'Comando',
    'commands.thDesc': 'Descripción',
    'cmd.setup': 'Crear roles y canales de voz predefinidos',
    'cmd.link': 'Vincular un emoji a un rol para el panel de reacciones',
    'cmd.unlink': 'Eliminar un vínculo emoji-rol',
    'cmd.panel': 'Generar el panel de selección de roles por reacción',
    'cmd.welcomeChannel': 'Establecer el canal de bienvenida',
    'cmd.welcomeMessage': 'Establecer mensaje de bienvenida (<code>{user}</code> para mencionar)',
    'cmd.welcomeImage': 'Establecer imagen de banner de bienvenida',
    'cmd.welcomeColor': 'Establecer color del embed de bienvenida',
    'cmd.welcomeView': 'Ver la configuración de bienvenida actual',
    'cmd.welcomeTest': 'Simular la entrada de un nuevo miembro',
    'cmd.welcomeReset': 'Borrar toda la configuración de bienvenida',
    'cmd.gvgSetup': 'Configurar el GvG recurrente',
    'cmd.gvgConfig': 'Ver la configuración de GvG actual',
    'cmd.gvgCreate': 'Crear y publicar un evento puntual',
    'cmd.gvgList': 'Listar los próximos eventos con sus IDs',
    'cmd.gvgCancel': 'Cancelar un evento próximo',
    'cmd.gvgEmoji': 'Personalizar el emoji de un job',
    'cmd.gvgReset': 'Eliminar la configuración recurrente',
    'cmd.wowlistConfig': 'Elegir tu casa de subastas',
    'cmd.wowlistAdd': 'Recibir un aviso cuando un ítem baje a tu precio, ej. <code>/wowlist add 2589 12g 50s</code>. El ID está en la URL de Wowhead (<code>item=2589</code>).',
    'cmd.wowlistRemove': 'Quitar un ítem de tu wishlist',
    'cmd.wowlistList': 'Ver tu wishlist y tu casa de subastas',
    'cmd.wowlistReset': 'Borrar tu perfil de subasta y toda tu wishlist',
    'cmd.wowlistChannel': '(Admin) Canal donde se publican las alertas de precio',
    'cmd.wowlistTest': '(Admin) Publicar una alerta de prueba en el canal de alertas',
    'cmd.language': 'Cambiar el idioma del bot por servidor',
    'cmd.help': 'Mostrar el panel de ayuda',
    'legal.title': 'Legal',
    'footer': 'BotHada &mdash; Bot de Configuración para Discord',
    'footer.disclaimer': 'World of Warcraft y Blizzard Entertainment son marcas registradas de Blizzard Entertainment, Inc. BotHada no está afiliado ni respaldado por Blizzard.',
  },
};

function setLanguage(lang) {
  const strings = translations[lang];
  if (!strings) return;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (strings[key]) el.textContent = strings[key];
  });

  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const key = el.getAttribute('data-i18n-html');
    if (strings[key]) el.innerHTML = strings[key];
  });

  document.documentElement.lang = lang;
  document.getElementById('langLabel').textContent = lang === 'en' ? 'ES' : 'EN';
  localStorage.setItem('bothada-lang', lang);
}

document.getElementById('langToggle').addEventListener('click', () => {
  const current = localStorage.getItem('bothada-lang') || 'en';
  setLanguage(current === 'en' ? 'es' : 'en');
});

// Initialize from saved preference or browser language
const saved = localStorage.getItem('bothada-lang');
const browserLang = navigator.language.startsWith('es') ? 'es' : 'en';
setLanguage(saved || browserLang);
