/**
 * Per-category page content for the redesigned category layout:
 * short lead under the H1, "Best ..." heading above the listings,
 * guide heading for the long intro (admin "Category intros" text) below the
 * listings, and an FAQ section (also emitted as FAQPage structured data).
 *
 * A category only switches to the new layout when it has an entry here,
 * so the design can be rolled out one category at a time.
 */
export interface CategoryFaq {
  q: string;
  a: string;
}

export interface CategoryPageContent {
  lead: string;
  listHeading: string;
  guideHeading: string;
  faqSubtitle: string;
  faqs: CategoryFaq[];
  /** Optional paragraphs shown under the Browse by Location / Food Style / Cuisine headings. */
  browseTexts?: { location?: string[]; foodStyle?: string[]; cuisine?: string[] };
}

export const CATEGORY_PAGE_CONTENT: Record<string, CategoryPageContent> = {
  '/clothing': {
    lead:
      'Find Islamic clothing in Ottawa at local stores selling abayas, hijabs, jilbabs, thobes and modest clothing for everyday wear and Eid.',
    listHeading: 'Best Islamic Clothing Stores in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about buying Islamic clothing in Ottawa',
    faqs: [
      {
        q: 'Where can I buy Islamic clothing in Ottawa?',
        a: 'Ottawa’s Islamic clothing stores are small independent boutiques spread across the city, including Hoda Fashion Store on Carling Avenue, Heba Boutique on Bank Street, Newins Boutique on Riverside Drive and Misk Boutique on Terry Fox Drive in Kanata. Each listing on this page shows the address, hours and phone number.',
      },
      {
        q: 'Where can I buy a hijab, an abaya or other modest clothing in Ottawa?',
        a: 'Most of the boutiques on this page carry hijabs, scarves and abayas for everyday wear, and some also stock occasion wear for Eid and weddings. Styles and sizes sell out quickly, so call the store before you go if you are looking for something specific.',
      },
      {
        q: 'Where can I buy a thobe or men’s Islamic clothing in Ottawa?',
        a: 'Men’s choice is smaller than women’s in Ottawa. Call the stores on this page to check whether they have thobes, jubbas or prayer caps in your size, especially in the weeks before Eid when stock moves fastest.',
      },
      {
        q: 'When is the best time to shop for Eid clothes in Ottawa?',
        a: 'Shop early in Ramadan. Boutiques bring in new stock before Eid, and popular styles and sizes are often gone by the last ten days. Many stores also extend their hours during Ramadan, so check the listing or call ahead.',
      },
      {
        q: 'How do I add my Islamic clothing store to Halal Ottawa?',
        a: 'Listing your store is free. Use the Add Listing button on this page, enter your store’s details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  '/listings': {
    lead: 'Browse every place in the Halal Ottawa directory, from fully halal restaurants, bakeries, grocery stores and butchers to mosques, Islamic schools, clothing stores and Muslim organizations.',
    listHeading: 'All Halal Places in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about the Halal Ottawa directory',
    faqs: [
      { q: 'What can I find in the Halal Ottawa directory?', a: 'Fully halal restaurants, bakeries, cafés, grocery stores and butchers, plus mosques, Islamic schools, Islamic clothing stores and Muslim organizations across Ottawa and Gatineau.' },
      { q: 'Are all the food businesses on this page fully halal?', a: 'Yes. Every restaurant, bakery, grocery store and butcher listed serves only halal meat, has no pork and serves no alcohol.' },
      { q: 'How do I find places near me?', a: 'Use the category and area pages, such as halal restaurants in Kanata, Orléans or downtown, or open a listing to see its address, opening hours and phone number.' },
      { q: 'How do I add a business that is missing?', a: 'Use the Add Listing page to submit it for free. Each submission is reviewed before it appears in the directory.' },
    ],
  },
  '/organizations': {
    lead: 'Find Muslim organizations in Ottawa, from Islamic centres with youth, family and education programs to food banks, charities and funeral services.',
    listHeading: 'Muslim Organizations and Islamic Centres in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about Muslim organizations in Ottawa',
    faqs: [
      { q: 'What kinds of Muslim organizations are there in Ottawa?', a: 'Ottawa has Islamic centres that run prayers, classes and youth and family programs, Muslim food banks and charities, schools and weekend madrasas, and a Muslim cemetery and funeral services.' },
      { q: 'Where can I get food or financial help from a Muslim organization in Ottawa?', a: 'Muslim food banks and many Islamic centres give food hampers and emergency help to people in need, often funded by zakat. Call ahead to ask about eligibility, hours and what documents to bring.' },
      { q: 'How do I arrange a Muslim funeral in Ottawa?', a: 'Contact your local mosque or Islamic centre first. Most can help with the ghusl, the janazah prayer and burial, and can put you in touch with the cemetery and a funeral home that handles Muslim burials.' },
      { q: 'Can I pay my zakat to an organization in Ottawa?', a: 'Yes. Many local Islamic centres and Muslim charities collect zakat and zakat al-fitr and distribute it to families in Ottawa. Ask how the funds are distributed and whether you will get a tax receipt.' },
      { q: 'How can I check that a Muslim charity is registered?', a: 'Search the organization’s name in the Canada Revenue Agency’s list of charities. Registered charities have a registration number and can issue official donation receipts for tax purposes.' },
      { q: 'How can I volunteer with a Muslim organization in Ottawa?', a: 'Most Islamic centres and food banks welcome volunteers, especially during Ramadan and Eid. Contact them directly or ask at the mosque after Jumu’ah prayer.' },
    ],
  },
  '/mosques': {
    lead:
      'Find a mosque in Ottawa near you, from large Islamic centres with daily prayers and Jumu’ah to small musallas in your neighbourhood.',
    listHeading: 'Mosques and Islamic Centres in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about mosques in Ottawa',
    faqs: [
      {
        q: 'How many mosques are there in Ottawa?',
        a: 'Halal Ottawa lists more than 20 mosques, musallas and Islamic centres across Ottawa, from large centres such as the Ottawa Muslim Association on Northwestern Avenue and the South Nepean Muslim Community (SNMC) on Woodroffe Avenue to small neighbourhood prayer spaces.',
      },
      {
        q: 'Where can I pray Jumu’ah in Ottawa?',
        a: 'Most of the larger mosques on this page hold Jumu’ah every Friday, and several run more than one session to fit everyone. Times change with the seasons, so check the mosque’s website or social media for this week’s khutbah times before you go.',
      },
      {
        q: 'Which mosques are in Barrhaven, Kanata and Orléans?',
        a: 'In Barrhaven, there is the Barrhaven Islamic Centre and SNMC on Woodroffe Avenue. In the west end, there is the Kanata Muslim Association and the Stittsville Muslim Association. In the east end, Masjid Bilal on Innes Road, Jamia Islamia on St. Joseph Boulevard and the Islamic Society of Gloucester serve Orléans and Gloucester. Downtown, the Centretown Mosque is on Kent Street.',
      },
      {
        q: 'Do mosques in Ottawa have prayer space for women?',
        a: 'Most of the larger mosques have a separate prayer area and entrance for women. Smaller musallas and workplace prayer rooms may have limited space or none, so contact the mosque before you go if you are not sure.',
      },
      {
        q: 'Where can I find prayer times for Ottawa mosques?',
        a: 'Each mosque sets its own iqamah times and publishes them on its website, app or social media, so the times can differ by a few minutes from one mosque to another. If you are praying on your own, you can use our Qibla direction tool to find the direction of prayer from anywhere in Ottawa.',
      },
      {
        q: 'How do I add a mosque or musalla to Halal Ottawa?',
        a: 'Adding a mosque, musalla or Islamic centre is free. Use the Add Listing button on this page, enter the details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  '/schools': {
    lead:
      'Compare Islamic schools in Ottawa, from full-time private schools that teach the Ontario curriculum with Islamic studies to weekend Quran, hifz and Arabic programs.',
    listHeading: 'Best Islamic Schools in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about Islamic schools in Ottawa',
    faqs: [
      {
        q: 'How many Islamic schools are there in Ottawa?',
        a: 'Halal Ottawa lists more than 15 Islamic schools and learning programs in Ottawa. They include full-time private schools from kindergarten to grade 12, weekend and evening madrasas run by local mosques, and Quran memorization (hifz) programs.',
      },
      {
        q: 'What is the difference between a full-time Islamic school and a weekend Islamic school?',
        a: 'A full-time Islamic school replaces regular school: it teaches the Ontario curriculum every weekday, with Islamic studies, Quran and Arabic added to the timetable. A weekend or evening Islamic school runs alongside public school, usually for a few hours on Saturdays, Sundays or weeknights, and focuses on Quran, Arabic and Islamic studies.',
      },
      {
        q: 'Is there a French Islamic school in Ottawa?',
        a: 'Yes. École Ibn Batouta teaches the Ontario curriculum in French from junior kindergarten to grade 12, with Islamic studies and a Quran memorization program.',
      },
      {
        q: 'How do I choose the best Islamic school in Ottawa for my child?',
        a: 'Visit the schools you are considering and ask about the grades they offer, class sizes, how many hours a week go to Quran, Arabic and Islamic studies, tuition and transport. For high school, check that the school is inspected by the Ontario Ministry of Education, so your child’s credits count towards the Ontario Secondary School Diploma (OSSD).',
      },
      {
        q: 'When should I apply to an Islamic school in Ottawa?',
        a: 'Apply as early as you can. Full-time Islamic schools in Ottawa often have waiting lists, and many open registration for September in the winter or early spring. Weekend programs usually register in late summer, before the school year starts.',
      },
      {
        q: 'How do I add an Islamic school to Halal Ottawa?',
        a: 'Adding a school or learning program is free. Use the Add Listing button on this page, enter the school’s details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  '/grocery': {
    lead:
      'Find halal grocery stores in Ottawa, from Arabic and Middle Eastern markets to North African, Somali, Afghan and South Asian grocers, most with a halal meat counter.',
    listHeading: 'Best Halal Grocery Stores in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal grocery stores in Ottawa',
    faqs: [
      {
        q: 'Where can I find a halal grocery store in Ottawa?',
        a: 'Halal grocery stores are spread across Ottawa, with the most on Merivale Road in Nepean, on Bank Street near South Keys, on McArthur Avenue in Vanier, on Mann Avenue in Sandy Hill and on Montréal Road. Across the river, Gatineau has several more along Boulevard Saint-Joseph and Boulevard Gréber.',
      },
      {
        q: 'Where can I find a Middle Eastern or Arabic grocery store in Ottawa?',
        a: 'Most halal grocery stores in Ottawa are Middle Eastern, Lebanese, Syrian or North African. They carry tahini, za’atar, olives, pickles, labneh, bulgur, fresh pita and Middle Eastern sweets, along with halal meat and chicken.',
      },
      {
        q: 'Is there an African grocery store in Ottawa?',
        a: 'Yes. Somali and East African grocers are grouped on Mann Avenue in Sandy Hill, and Moroccan and Algerian grocers in Ottawa and Gatineau stock couscous, harissa, msemen and North African sweets.',
      },
      {
        q: 'Do halal grocery stores in Ottawa sell halal meat?',
        a: 'Most of them have a halal butcher counter with fresh chicken, beef, lamb and goat, and many will cut to order. For dedicated meat shops, see our Butchers page.',
      },
      {
        q: 'Are halal grocery stores in Ottawa open on Sundays?',
        a: 'Almost all of them are open seven days a week, although some close earlier on Sundays. Each listing shows the store’s current opening hours and phone number.',
      },
      {
        q: 'How do I add my halal grocery store to Halal Ottawa?',
        a: 'Listing your store is free. Use the Add Listing button on this page, enter your store’s details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  '/butchers': {
    lead:
      'Find halal butchers in Ottawa for fresh halal beef, lamb, goat and chicken, from dedicated meat shops to grocery stores with a full halal meat counter.',
    listHeading: 'Best Halal Butchers in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal butchers and halal meat in Ottawa',
    faqs: [
      {
        q: 'Where can I buy halal meat in Ottawa?',
        a: 'Halal butchers and meat shops are spread across Ottawa, with the most in Nepean, along Bank Street around South Keys, in Vanier and in Orléans. Gatineau also has several Moroccan and Algerian boucheries on Boulevard Saint-Joseph and Boulevard Gréber.',
      },
      {
        q: 'Where can I buy halal steak in Ottawa?',
        a: 'Many halal butchers in Ottawa cut steaks to order, such as ribeye, striploin and T-bone. Call ahead if you want a specific thickness or a larger cut, since steak stock is smaller than ground beef and stewing meat.',
      },
      {
        q: 'Can I buy halal burgers and ground beef in Ottawa?',
        a: 'Yes. Halal butchers sell fresh ground beef and lamb, and many also make their own burger patties, kofta mix and marinated meats for the grill.',
      },
      {
        q: 'Do halal butchers in Ottawa deliver?',
        a: 'Some do, and many take orders by phone so your meat is cut and ready for pickup. Call the shop to ask about delivery areas and minimum orders.',
      },
      {
        q: 'How do I order a lamb for Eid al-Adha or an aqiqah in Ottawa?',
        a: 'Call a halal butcher a few weeks before Eid to reserve a whole or half lamb or goat, tell them how you want it cut, and confirm the pickup day. Orders often fill up before Eid al-Adha, so book early.',
      },
      {
        q: 'Is all halal meat in Ottawa hand-slaughtered (zabiha)?',
        a: 'Not always. Some suppliers use hand slaughter and others use mechanical slaughter with a blessing. If it matters to you, ask the butcher which supplier they use and how the meat is certified.',
      },
      {
        q: 'How do I add my halal butcher shop to Halal Ottawa?',
        a: 'Listing your shop is free. Use the Add Listing button on this page, enter your shop’s details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  '/restaurants': {
    lead:
      'Find the best halal restaurants in Ottawa, from shawarma counters and Lebanese grills to Turkish, Afghan, Pakistani and Chinese kitchens in every part of the city.',
    listHeading: 'Best Halal Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food and halal restaurants in Ottawa',
    browseTexts: {
      location: [
        'Downtown has the most halal restaurants in Ottawa, from quick bites in the ByWard Market and on Rideau Street to student spots in Sandy Hill and sit-down dining in Centretown. Outside the core, Bank Street, Montréal Road and Merivale Road are long halal food strips, Kanata is strong for Turkish food, Orléans for Lebanese family restaurants, and Barrhaven for bakeries and breakfast.',
      ],
      foodStyle: [
        'Beyond shawarma, Ottawa has dozens of halal burger, fried chicken and pizza places, plus bakeries and cafés for breakfast, brunch and desserts. Many stay open past midnight, some until 3 a.m. on weekends, and shawarma wraps, falafel and manakish are the best value for a cheap meal. For a special occasion, Turkish, Lebanese, Afghan and mandi restaurants offer family platters and set menus.',
      ],
      cuisine: [
        'Middle Eastern food leads halal dining in Ottawa, with Lebanese and Syrian shawarma, charcoal grills and mezze, and Yemeni mandi served on large sharing platters. Turkish kebabs and pide, Afghan and Persian kabobs with rice, Pakistani and Indian biryani and karahi, and North African tagine are also easy to find, while halal Chinese, Mexican and Italian food is rarer.',
      ],
    },
    faqs: [
      {
        q: 'What are the best halal restaurants in Ottawa?',
        a: 'The best halal restaurant depends on what you feel like eating. Ottawa is strongest for shawarma, Lebanese grills, Turkish kebabs and Afghan kabobs, with good options for burgers, fried chicken, pizza and South Asian food too. Use the cuisine and area pages on this page to narrow the list down, then check each listing’s hours and menu.',
      },
      {
        q: 'Are all the restaurants on Halal Ottawa fully halal?',
        a: 'Yes. Every restaurant on this page serves only halal meat and chicken, with no pork and no alcohol on the menu. Restaurants that only offer a few halal options while serving pork or alcohol are not listed.',
      },
      {
        q: 'Where can I find halal food in downtown Ottawa?',
        a: 'Downtown has the most halal restaurants in the city, with more than 40 spread across the ByWard Market, Rideau Street, Sandy Hill, Centretown and Preston Street. See the Downtown page for the full list.',
      },
      {
        q: 'Which halal restaurants in Ottawa are open late?',
        a: 'Many shawarma, burger and pizza places stay open until 11 p.m. or later, and some serve until 3 a.m. or later on weekends. Each listing shows the restaurant’s opening hours, so check before you go.',
      },
      {
        q: 'Is there halal Chinese food in Ottawa?',
        a: 'Yes, but the choice is small, because pork, lard and cooking wine are standard in many Chinese kitchens. Ottawa has a Uyghur restaurant serving hand-pulled noodles and lamb skewers, plus a few places with halal wok dishes and Indo-Chinese food. See the Chinese page for the current list.',
      },
      {
        q: 'Where can I find halal Indian or Pakistani food in Ottawa?',
        a: 'Halal Pakistani and Indian restaurants in Ottawa serve biryani, karahi, nihari, tandoori and kabobs, and several Afghan restaurants offer similar rice and kabob dishes. See the Pakistani, Indian and Afghan pages for the full lists.',
      },
      {
        q: 'Can I order halal food for delivery in Ottawa?',
        a: 'Yes. Most halal restaurants in Ottawa deliver through the main delivery apps, and many also take phone orders for pickup. Check the restaurant’s listing for its phone number and website.',
      },
      {
        q: 'How do I add a halal restaurant to Halal Ottawa?',
        a: 'Adding a fully halal restaurant is free. Use the Add Listing button on this page, enter the restaurant’s details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  // Restaurant area, food style and cuisine pages.
  '/restaurants/orleans': {
    lead: 'Find halal restaurants in Orléans, from Lebanese shawarma and grills to Pakistani, Indian and Afghan kitchens across Ottawa’s east end.',
    listHeading: 'Best Halal Restaurants in Orléans',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food in Orléans',
    faqs: [
      { q: 'Where are most halal restaurants in Orléans?', a: 'Most are on or near St. Joseph Boulevard, Innes Road and Tenth Line Road.' },
      { q: 'What kind of halal food is popular in Orléans?', a: 'Lebanese and Middle Eastern food leads, especially shawarma, grilled chicken and family platters. Pakistani, Indian and Afghan restaurants add biryani, curries and kabobs.' },
      { q: 'Are the restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Are there halal family restaurants in Orléans?', a: 'Yes. Several Lebanese and South Asian restaurants have dining rooms and family-size platters, which makes the east end a good choice for group dinners and Eid meals.' },
    ],
  },
  '/restaurants/kanata': {
    lead: 'Find halal restaurants in Kanata, the best part of Ottawa’s west end for Turkish food, with shawarma, kebabs, pide and Turkish breakfast.',
    listHeading: 'Best Halal Restaurants in Kanata',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food in Kanata',
    faqs: [
      { q: 'What is the most popular halal food in Kanata?', a: 'Turkish food stands out in Kanata, with kebab houses, pide and Turkish breakfast. Shawarma, Mediterranean grills and halal poutine are also easy to find.' },
      { q: 'Where are the halal restaurants in Kanata?', a: 'Most are along Kanata Avenue, Eagleson Road, March Road and Terry Fox Drive, close to the Kanata Centrum and the Kanata North tech park.' },
      { q: 'Are the restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Is there halal food near the Kanata North tech park?', a: 'Yes, there are a few halal options on and near March Road, and the rest of Kanata is a short drive away.' },
    ],
  },
  '/restaurants/barrhaven': {
    lead: 'Find halal restaurants in Barrhaven, from Lebanese and Turkish bakeries to shawarma, breakfast and brunch spots in Ottawa’s south end.',
    listHeading: 'Best Halal Restaurants in Barrhaven',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food in Barrhaven',
    faqs: [
      { q: 'What halal food can I find in Barrhaven?', a: 'Barrhaven is strongest for Middle Eastern bakeries, shawarma and breakfast. Lebanese, Turkish, Syrian and Afghan places are all represented.' },
      { q: 'Where are the halal restaurants in Barrhaven?', a: 'They are spread across Barrhaven, with several along Woodroffe Avenue and Longfields Drive and in the shopping areas near the town centre.' },
      { q: 'Are the restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Is there halal brunch in Barrhaven?', a: 'Yes. Several bakeries and cafés serve halal breakfast and brunch, from manakish and Lebanese breakfast plates to Turkish breakfast.' },
    ],
  },
  '/restaurants/downtown': {
    lead: 'Find halal restaurants in downtown Ottawa, from the ByWard Market and Rideau Street to Centretown, Bank Street and Sandy Hill.',
    listHeading: 'Best Halal Restaurants in Downtown Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food in downtown Ottawa',
    faqs: [
      { q: 'Where is the best area downtown for halal food?', a: 'The ByWard Market and Rideau Street are best for quick and late-night food, Bank Street through Centretown has the most variety, and Sandy Hill is closest to the University of Ottawa.' },
      { q: 'Is there late-night halal food downtown?', a: 'Yes. Many shawarma, burger and poutine places in the ByWard Market and on Rideau Street stay open past midnight, especially on weekends.' },
      { q: 'Are the restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Is there halal food near Parliament Hill?', a: 'Yes. Bank Street and the ByWard Market are both a short walk from Parliament Hill and have shawarma, grills and cafés.' },
    ],
  },
  '/restaurants/nepean': {
    lead: 'Find halal restaurants in Nepean, from shawarma and Middle Eastern bakeries on Merivale Road to Turkish, Afghan and Syrian kitchens across Ottawa’s west end.',
    listHeading: 'Best Halal Restaurants in Nepean',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food in Nepean',
    faqs: [
      { q: 'Where are the halal restaurants in Nepean?', a: 'Merivale Road has the most, with more along Carling Avenue, Clyde Avenue and Robertson Road in Bells Corners.' },
      { q: 'What kind of halal food is popular in Nepean?', a: 'Shawarma and Middle Eastern food lead, followed by Turkish, Afghan, Lebanese and Syrian restaurants and bakeries.' },
      { q: 'Are the restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Is there halal breakfast in Nepean?', a: 'Yes. Several bakeries and Turkish and Lebanese spots serve manakish, Turkish breakfast and other halal breakfast and brunch dishes.' },
    ],
  },
  '/restaurants/gloucester': {
    lead: 'Find halal restaurants in Gloucester, from Middle Eastern bakeries and shawarma to Afghan, Indian, Pakistani and Persian kitchens in Ottawa’s east end.',
    listHeading: 'Best Halal Restaurants in Gloucester',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food in Gloucester',
    faqs: [
      { q: 'Where are the halal restaurants in Gloucester?', a: 'Most are on Cyrville Road, Lancaster Road, Innes Road and Montréal Road east of St. Laurent Boulevard.' },
      { q: 'What kind of halal food can I find in Gloucester?', a: 'Middle Eastern and Mediterranean food, Afghan kabobs, Indian and Pakistani curries and Persian dishes, plus bakeries, cafés and poutine.' },
      { q: 'Are the restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Is Gloucester close to other halal food areas?', a: 'Yes. Vanier and Orléans are a short drive away, and both have many more halal restaurants.' },
    ],
  },
  '/restaurants/vanier': {
    lead: 'Find halal restaurants in Vanier, with shawarma, Syrian and Lebanese grills, burgers and bakeries along Montréal Road and McArthur Avenue.',
    listHeading: 'Best Halal Restaurants in Vanier',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food in Vanier',
    faqs: [
      { q: 'Where are the halal restaurants in Vanier?', a: 'Most are on Montréal Road and McArthur Avenue, with a few on Beechwood Avenue and St. Laurent Boulevard.' },
      { q: 'What kind of halal food is popular in Vanier?', a: 'Shawarma leads, along with Syrian and Lebanese grills, halal burgers, fried chicken and Middle Eastern bakeries.' },
      { q: 'Are the restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Is Vanier close to downtown Ottawa?', a: 'Yes. Vanier is just east of downtown across the Rideau River, a short drive or bus ride from the ByWard Market.' },
    ],
  },
  '/restaurants/alta-vista': {
    lead: 'Find halal restaurants in Alta Vista, with shawarma, Middle Eastern bakeries and Syrian, Turkish, Iraqi and Pakistani food close to Bank Street and the hospitals.',
    listHeading: 'Best Halal Restaurants in Alta Vista',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food in Alta Vista',
    faqs: [
      { q: 'Where are the halal restaurants in Alta Vista?', a: 'Most are on Bank Street around Heron Road, with a few more on Alta Vista Drive and St. Laurent Boulevard.' },
      { q: 'What kind of halal food can I find in Alta Vista?', a: 'Mostly shawarma and Middle Eastern food, with Syrian, Turkish, Iraqi and Pakistani options and a couple of bakeries.' },
      { q: 'Are the restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Is there halal food near the Ottawa Hospital General Campus and CHEO?', a: 'Yes. Alta Vista Drive, Bank Street and St. Laurent Boulevard are all a short drive from the hospitals.' },
    ],
  },
  '/restaurants/south-keys': {
    lead: 'Find halal restaurants in South Keys, home to Ottawa’s biggest halal food strip on Bank Street, with shawarma, burgers, poutine, bakeries and Lebanese grills.',
    listHeading: 'Best Halal Restaurants in South Keys',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food in South Keys',
    faqs: [
      { q: 'Where are the halal restaurants in South Keys?', a: 'Most are on Bank Street between Walkley Road and Hunt Club Road, with more on Walkley Road, Hunt Club Road and further south on Bank Street toward Leitrim.' },
      { q: 'What kind of halal food is popular in South Keys?', a: 'Shawarma, halal burgers and poutine lead, along with Lebanese and Mediterranean grills, bakeries, breakfast spots and fried chicken.' },
      { q: 'Are the restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Is there late-night halal food in South Keys?', a: 'Yes. Some shawarma and burger places on Bank Street stay open late, especially on weekends. Check each listing for its hours.' },
    ],
  },
  '/restaurants/bakery': {
    lead: 'Find halal bakeries in Ottawa, from Lebanese and Syrian bakeries for manakish and fatayer to Turkish bakeries for simit, pide and baklava.',
    listHeading: 'Best Halal Bakeries in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal bakeries in Ottawa',
    faqs: [
      { q: 'What do halal bakeries in Ottawa sell?', a: 'Most are Middle Eastern bakeries selling manakish with za’atar or cheese, meat and spinach fatayer, fresh pita, ka’ak and sweets such as baklava, knafeh and maamoul. Turkish bakeries add simit, pide and börek.' },
      { q: 'Are baked goods at these bakeries free of alcohol and pork gelatin?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served. If you have doubts about a specific dessert or filling, ask the bakery.' },
      { q: 'Where are the halal bakeries in Ottawa?', a: 'They are spread across the city, with the most downtown, along Bank Street near South Keys and in Nepean. Orléans, Kanata and Barrhaven each have a few.' },
      { q: 'Can I order sweets for Eid or a party?', a: 'Yes. Most bakeries take orders for trays of baklava, maamoul and other sweets. Order a few days ahead before Eid and during Ramadan, when they get very busy.' },
    ],
  },
  '/restaurants/pizza': {
    lead: 'Find halal pizza in Ottawa, with halal pepperoni, chicken and beef toppings at pizzerias and Middle Eastern bakeries across the city.',
    listHeading: 'Best Halal Pizza in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal pizza in Ottawa',
    faqs: [
      { q: 'Is the pepperoni at these pizzerias halal?', a: 'Yes. The places on this page are fully halal, so pepperoni and other cured toppings are made from halal beef or chicken, never pork.' },
      { q: 'Are the pizzerias on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Where can I find halal pizza in Ottawa?', a: 'Downtown has the most options, with more in Vanier and Nepean. Several Middle Eastern bakeries also bake pizza alongside manakish.' },
      { q: 'Do halal pizzerias in Ottawa deliver?', a: 'Most offer delivery through the main delivery apps or their own phone line, and many have late-night hours on weekends.' },
    ],
  },
  '/restaurants/burgers': {
    lead: 'Find halal burgers in Ottawa, from smash burgers and classic beef patties to halal chicken burgers, wings and poutine.',
    listHeading: 'Best Halal Burgers in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal burgers in Ottawa',
    faqs: [
      { q: 'Is the beef in these burgers halal?', a: 'Yes. Every place on this page is fully halal, so all the beef and chicken are halal, there is no pork or bacon and no alcohol is served.' },
      { q: 'Where are the best areas for halal burgers in Ottawa?', a: 'The Bank Street strip near South Keys has the most halal burger places, followed by downtown and Vanier.' },
      { q: 'Do halal burger places in Ottawa serve beef bacon?', a: 'Some offer beef or turkey bacon instead of pork bacon. Check the menu or ask the restaurant.' },
      { q: 'Are halal burger places open late?', a: 'Many are, especially downtown and on Bank Street, with some open past midnight on weekends.' },
    ],
  },
  '/restaurants/cafes': {
    lead: 'Find halal cafés in Ottawa for Turkish and Arabic coffee, mint tea, fresh juices, pastries and light meals, with no alcohol on the menu.',
    listHeading: 'Best Halal Cafés in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal cafés in Ottawa',
    faqs: [
      { q: 'What makes a café halal?', a: 'A halal café serves no alcohol, uses no pork or pork gelatin in its food, and uses halal meat in any sandwiches or hot dishes. Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'What can I order at a halal café in Ottawa?', a: 'Expect Turkish and Arabic coffee, mint tea, lattes, fresh juices and smoothies, plus pastries, sandwiches, manakish and desserts such as baklava and knafeh.' },
      { q: 'Where are the halal cafés in Ottawa?', a: 'Most are downtown, around the ByWard Market, Centretown and Bank Street, with a few in South Keys and Gloucester.' },
      { q: 'Are halal cafés good for studying or meetings?', a: 'Many are. Downtown cafés near the University of Ottawa are popular with students and small groups.' },
    ],
  },
  '/restaurants/seafood': {
    lead: 'Find halal seafood restaurants in Ottawa for grilled fish, shrimp and calamari at Lebanese, Mediterranean and Middle Eastern kitchens.',
    listHeading: 'Best Halal Seafood Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal seafood in Ottawa',
    faqs: [
      { q: 'Is seafood halal?', a: 'Fish is accepted as halal by all the major schools of Islamic law. Shrimp and other shellfish are accepted by most, but some Hanafi scholars disagree, so check what your own practice allows.' },
      { q: 'Are the seafood restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served. That matters for seafood, since many restaurants cook fish with wine or beer batter.' },
      { q: 'What seafood dishes can I find?', a: 'Grilled whole fish, fish and chips, shrimp platters, calamari and Lebanese sayadieh, a spiced fish and rice dish.' },
      { q: 'Where are the halal seafood restaurants in Ottawa?', a: 'Most are along Bank Street near South Keys and downtown, with a few in Nepean.' },
    ],
  },
  '/restaurants/steakhouse': {
    lead: 'Find halal steak in Ottawa at grills and steakhouses serving halal ribeye, striploin, mixed grills and lamb chops.',
    listHeading: 'Best Halal Steakhouses in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal steak in Ottawa',
    faqs: [
      { q: 'Where can I find halal steak in Ottawa?', a: 'Halal steak is mostly served at Mediterranean and Turkish grills, with a few spots along Bank Street near South Keys and in Vanier.' },
      { q: 'Are the steakhouses on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served. Traditional steakhouses usually serve wine and beer, so they are not listed here.' },
      { q: 'What cuts can I order?', a: 'Ribeye, striploin and tenderloin are the most common, along with lamb chops and mixed grill platters.' },
      { q: 'Is halal steak good for a special occasion?', a: 'Yes. The grills on this page have sit-down dining rooms, and some take reservations for birthdays and family dinners.' },
    ],
  },
  '/restaurants/shawarma': {
    lead: 'Find the best halal shawarma in Ottawa, the city’s signature halal food, with chicken and beef wraps and plates with garlic sauce.',
    listHeading: 'Best Halal Shawarma in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal shawarma in Ottawa',
    faqs: [
      { q: 'Why is Ottawa known for shawarma?', a: 'Ottawa has a large Lebanese community, and Lebanese families opened many of the city’s first shawarma shops. Today there is a shawarma place in almost every neighbourhood, and the city is often called the shawarma capital of Canada.' },
      { q: 'Is all shawarma in Ottawa halal?', a: 'Most is, but not all, and some shawarma restaurants also serve alcohol or pork. Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'How should I order shawarma in Ottawa?', a: 'Order a chicken or beef wrap with garlic sauce, pickled turnips and hot sauce, or a plate with rice, potatoes, salad and hummus. Shawarma poutine is a local favourite.' },
      { q: 'Where can I get late-night shawarma?', a: 'Downtown and Bank Street have the most late-night shawarma, with some places open until 2 or 3 a.m. on weekends.' },
    ],
  },
  '/restaurants/poutine': {
    lead: 'Find halal poutine in Ottawa, from the classic fries, cheese curds and gravy to shawarma poutine topped with garlic sauce.',
    listHeading: 'Best Halal Poutine in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal poutine in Ottawa',
    faqs: [
      { q: 'Is poutine gravy halal?', a: 'Not always. Gravy is often made from beef or chicken stock that may not be halal, and some recipes use pork. Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'What is shawarma poutine?', a: 'It is an Ottawa favourite: fries and cheese curds topped with chicken or beef shawarma, gravy or garlic sauce, and sometimes hot sauce.' },
      { q: 'Where can I find halal poutine in Ottawa?', a: 'Most shawarma and burger places serve it. Downtown and the Bank Street strip near South Keys have the most options.' },
      { q: 'Is halal poutine available late at night?', a: 'Yes. Many downtown shawarma and burger spots serve poutine past midnight on weekends.' },
    ],
  },
  '/restaurants/brunch': {
    lead: 'Find halal brunch in Ottawa, from Turkish breakfast spreads and Lebanese breakfast plates to eggs, pancakes and halal beef bacon.',
    listHeading: 'Best Halal Brunch in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal brunch in Ottawa',
    faqs: [
      { q: 'What does a halal brunch include?', a: 'Expect eggs, halal sausages or beef bacon, pancakes and French toast, along with Turkish breakfast spreads and Lebanese plates of foul, labneh, hummus and manakish.' },
      { q: 'Are the brunch spots on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served. Mimosas and other brunch cocktails are not served.' },
      { q: 'Do I need a reservation for halal brunch?', a: 'On weekends, yes if possible. Turkish breakfast spots fill up from late morning on Saturdays and Sundays.' },
      { q: 'Where can I find halal brunch in Ottawa?', a: 'Downtown has the most options, with more in Nepean, Barrhaven and Kanata.' },
    ],
  },
  '/restaurants/breakfast': {
    lead: 'Find halal breakfast in Ottawa, from manakish and Lebanese breakfast plates to Turkish breakfast, eggs and halal beef bacon.',
    listHeading: 'Best Halal Breakfast in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal breakfast in Ottawa',
    faqs: [
      { q: 'What is a typical halal breakfast in Ottawa?', a: 'Lebanese bakeries serve manakish, foul and labneh, Turkish spots serve full Turkish breakfast spreads and menemen, and cafés serve eggs with halal sausages or beef bacon.' },
      { q: 'Are the breakfast places on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'What time do halal breakfast places open?', a: 'Bakeries usually open early in the morning, while Turkish breakfast spots and cafés tend to open mid-morning. Check each listing for its hours.' },
      { q: 'Where can I get halal breakfast in Ottawa?', a: 'Downtown has the most options, with more along Bank Street near South Keys, in Nepean and in Barrhaven.' },
    ],
  },
  '/restaurants/fried-chicken': {
    lead: 'Find halal fried chicken in Ottawa, with crispy chicken, wings, tenders and chicken burgers at fully halal restaurants.',
    listHeading: 'Best Halal Fried Chicken in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal fried chicken in Ottawa',
    faqs: [
      { q: 'Is the chicken at these places halal?', a: 'Yes. Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served. Some places use hand-slaughtered chicken and others use machine-slaughtered halal chicken, so ask if that matters to you.' },
      { q: 'Are big fried chicken chains in Ottawa halal?', a: 'Most national chains are not halal in Ottawa. This page lists fully halal places instead.' },
      { q: 'What styles of fried chicken can I find?', a: 'Classic Southern-style fried chicken, wings with sauces, tenders, Nashville hot chicken and crispy chicken burgers, often with fries and poutine.' },
      { q: 'Where can I find halal fried chicken in Ottawa?', a: 'Downtown, the Bank Street strip near South Keys and Vanier have the most options.' },
    ],
  },
  '/restaurants/tacos': {
    lead: 'Find halal tacos in Ottawa, with halal beef, chicken and shawarma fillings at fully halal restaurants.',
    listHeading: 'Best Halal Tacos in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal tacos in Ottawa',
    faqs: [
      { q: 'Are the tacos on this page halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'What kind of halal tacos can I find in Ottawa?', a: 'Most halal tacos in Ottawa are made with halal beef or chicken, and some places fill them with shawarma or Moroccan-spiced meat.' },
      { q: 'Where can I find halal tacos in Ottawa?', a: 'Most of the options are downtown.' },
      { q: 'Is halal Mexican food common in Ottawa?', a: 'Not yet. Fully halal Mexican restaurants are rare, so tacos are mostly served at Middle Eastern and fusion restaurants.' },
    ],
  },
  '/restaurants/turkish': {
    lead: 'Find halal Turkish restaurants in Ottawa for kebabs, pide, lahmacun, Turkish breakfast and baklava, with the most choice in Kanata.',
    listHeading: 'Best Halal Turkish Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Turkish food in Ottawa',
    faqs: [
      { q: 'What should I order at a Turkish restaurant?', a: 'Try Adana or Iskender kebab, pide, lahmacun, and a Turkish breakfast spread on the weekend. Finish with baklava or künefe and Turkish tea.' },
      { q: 'Are the Turkish restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served. Some Turkish restaurants serve wine or rakı, so they are not listed.' },
      { q: 'Where are the halal Turkish restaurants in Ottawa?', a: 'Kanata has the most, with more in Nepean, downtown and along Bank Street near South Keys.' },
      { q: 'Do Turkish restaurants in Ottawa serve Turkish breakfast?', a: 'Several do, usually on weekends, with cheeses, olives, eggs, menemen, honey and fresh bread to share.' },
    ],
  },
  '/restaurants/middle-eastern': {
    lead: 'Find halal Middle Eastern restaurants in Ottawa, from Lebanese and Syrian shawarma, grills and mezze to Yemeni mandi served on sharing platters.',
    listHeading: 'Best Halal Middle Eastern Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Middle Eastern food in Ottawa',
    faqs: [
      { q: 'What is the most popular Middle Eastern food in Ottawa?', a: 'Shawarma, by far. Grilled chicken, kebabs, falafel, mezze such as hummus and fattoush, and Yemeni mandi are also very popular.' },
      { q: 'Are the Middle Eastern restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Where are the best areas for Middle Eastern food in Ottawa?', a: 'Downtown, the Bank Street strip near South Keys, Nepean and Vanier have the most Middle Eastern restaurants.' },
      { q: 'What is mandi?', a: 'Mandi is a Yemeni dish of slow-cooked lamb or chicken served on spiced rice, usually on a large platter for sharing.' },
    ],
  },
  '/restaurants/moroccan': {
    lead: 'Find halal Moroccan restaurants in Ottawa for tagine, couscous, merguez, msemen and mint tea.',
    listHeading: 'Best Halal Moroccan Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Moroccan food in Ottawa',
    faqs: [
      { q: 'What should I order at a Moroccan restaurant?', a: 'Try a chicken or lamb tagine, couscous with vegetables and meat, grilled merguez sausage, and msemen or harcha with mint tea.' },
      { q: 'Are the Moroccan restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Is merguez halal?', a: 'Merguez is traditionally made with lamb or beef, but check that the meat is halal. At the places on this page it is.' },
      { q: 'Where can I find Moroccan food in Ottawa?', a: 'Moroccan restaurants and bakeries are spread across the city, with a few downtown.' },
    ],
  },
  '/restaurants/lebanese': {
    lead: 'Find halal Lebanese restaurants in Ottawa for shawarma, charcoal-grilled chicken, mezze, manakish and Lebanese sweets.',
    listHeading: 'Best Halal Lebanese Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Lebanese food in Ottawa',
    faqs: [
      { q: 'Why is there so much Lebanese food in Ottawa?', a: 'Ottawa has one of the largest Lebanese communities in Canada, and Lebanese families opened many of the city’s shawarma shops and bakeries.' },
      { q: 'Are the Lebanese restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served. Some Lebanese restaurants serve arak or wine, so they are not listed.' },
      { q: 'What should I order at a Lebanese restaurant?', a: 'Try shawarma, shish taouk, a mixed grill, mezze such as hummus, fattoush and tabbouleh, and manakish for breakfast.' },
      { q: 'Where are the Lebanese restaurants in Ottawa?', a: 'Orléans and downtown have the most, with more along Bank Street near South Keys and in Nepean.' },
    ],
  },
  '/restaurants/syrian': {
    lead: 'Find halal Syrian restaurants in Ottawa for shawarma, grills, Aleppo-style kebabs, fatteh and Syrian sweets.',
    listHeading: 'Best Halal Syrian Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Syrian food in Ottawa',
    faqs: [
      { q: 'What should I order at a Syrian restaurant?', a: 'Try chicken or beef shawarma, kebabs, fatteh, and Syrian sweets such as knafeh, baklava and halawet el jibn.' },
      { q: 'Are the Syrian restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'How is Syrian shawarma different from Lebanese?', a: 'They are close, but Syrian shawarma is often wrapped thinner and toasted, and served with garlic sauce and pickles.' },
      { q: 'Where are the Syrian restaurants in Ottawa?', a: 'Nepean, downtown and Vanier have the most Syrian restaurants and bakeries.' },
    ],
  },
  '/restaurants/pakistani': {
    lead: 'Find halal Pakistani restaurants in Ottawa for biryani, karahi, nihari, haleem, kebabs and fresh naan.',
    listHeading: 'Best Halal Pakistani Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Pakistani food in Ottawa',
    faqs: [
      { q: 'What should I order at a Pakistani restaurant?', a: 'Try chicken or goat biryani, karahi, nihari, haleem, seekh kebabs and fresh naan, with lassi or chai.' },
      { q: 'Are the Pakistani restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Do Pakistani restaurants in Ottawa have buffets?', a: 'A few do. Check each listing or call ahead for buffet days and times.' },
      { q: 'Where are the Pakistani restaurants in Ottawa?', a: 'Orléans, Nepean and downtown have the most, with a few in Gloucester.' },
    ],
  },
  '/restaurants/afghani': {
    lead: 'Find halal Afghan restaurants in Ottawa for kabuli pulao, kabobs, mantu, bolani and fresh Afghan bread.',
    listHeading: 'Best Halal Afghan Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Afghan food in Ottawa',
    faqs: [
      { q: 'What should I order at an Afghan restaurant?', a: 'Try kabuli pulao, rice with lamb, carrots and raisins, along with chicken or lamb kabobs, mantu dumplings, bolani and Afghan bread.' },
      { q: 'Are the Afghan restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Where are the Afghan restaurants in Ottawa?', a: 'Nepean and Gloucester have the most, with more in Orléans and Barrhaven.' },
      { q: 'Is Afghan food spicy?', a: 'Usually not. It is well spiced but mild, with chutney on the side for heat.' },
    ],
  },
  '/restaurants/indian': {
    lead: 'Find halal Indian restaurants in Ottawa for biryani, butter chicken, tandoori, kebabs and curries made with halal meat.',
    listHeading: 'Best Halal Indian Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Indian food in Ottawa',
    faqs: [
      { q: 'Is all Indian food in Ottawa halal?', a: 'No. Many Indian restaurants use non-halal meat or serve alcohol. Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'What should I order at a halal Indian restaurant?', a: 'Try butter chicken, biryani, tandoori chicken, lamb or goat curry, seekh kebabs and fresh naan.' },
      { q: 'Are there vegetarian options?', a: 'Yes. Indian menus have many vegetarian dishes, such as chana masala, daal, paneer and vegetable biryani.' },
      { q: 'Where are the halal Indian restaurants in Ottawa?', a: 'Downtown has the most, with more in South Keys, Orléans and Gloucester.' },
    ],
  },
  '/restaurants/persian': {
    lead: 'Find halal Persian restaurants in Ottawa for chelo kabab, saffron rice, stews and Persian sweets.',
    listHeading: 'Best Halal Persian Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Persian food in Ottawa',
    faqs: [
      { q: 'What should I order at a Persian restaurant?', a: 'Try chelo kabab, koobideh or joojeh kabab with saffron rice, and stews such as ghormeh sabzi and gheimeh.' },
      { q: 'Are the Persian restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'Where can I find Persian food in Ottawa?', a: 'Persian restaurants and bakeries are spread across the city, with a couple downtown.' },
      { q: 'Do Persian bakeries in Ottawa sell sweets?', a: 'Yes. Look for nan-e berenji, zoolbia, bamieh and saffron pastries, especially around Nowruz.' },
    ],
  },
  '/restaurants/mediterranean': {
    lead: 'Find halal Mediterranean restaurants in Ottawa for shawarma, grilled chicken, kebabs, falafel, salads and mezze.',
    listHeading: 'Best Halal Mediterranean Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Mediterranean food in Ottawa',
    faqs: [
      { q: 'What is Mediterranean food in Ottawa?', a: 'In Ottawa it usually means Lebanese, Greek-style and Turkish dishes: shawarma, grilled chicken and kebabs, falafel, rice, potatoes, salads, hummus and garlic sauce.' },
      { q: 'Are the Mediterranean restaurants on this page fully halal?', a: 'Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served. Many Greek-style restaurants serve pork souvlaki or wine, so they are not listed.' },
      { q: 'Is Mediterranean food healthy?', a: 'It can be. Grilled chicken, salads, hummus and rice plates are a lighter choice than fried food.' },
      { q: 'Where are the Mediterranean restaurants in Ottawa?', a: 'The Bank Street strip near South Keys and downtown have the most, with more in Vanier and Nepean.' },
    ],
  },
  '/restaurants/italian': {
    lead: 'Find halal Italian food in Ottawa, from pizza with halal pepperoni to pasta, lasagna and panini made with halal meat.',
    listHeading: 'Best Halal Italian Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal Italian food in Ottawa',
    faqs: [
      { q: 'Is Italian food halal?', a: 'Not always. Italian cooking often uses pork such as pancetta and prosciutto, and wine in sauces. Every place on this page is fully halal, so all the meat is halal, there is no pork on the menu and no alcohol is served.' },
      { q: 'What halal Italian dishes can I find in Ottawa?', a: 'Pizza with halal pepperoni, pasta with halal beef or chicken, lasagna, panini and wings.' },
      { q: 'Where can I find halal Italian food in Ottawa?', a: 'Downtown has the most, with a few more along Bank Street near South Keys.' },
      { q: 'Are there fully halal Italian fine dining restaurants in Ottawa?', a: 'Very few. Most halal Italian food is served at pizzerias and casual restaurants.' },
    ],
  },
};

export function getCategoryPageContent(path: string | undefined | null): CategoryPageContent | null {
  if (!path) return null;
  const clean = path.replace(/\/+$/, '').toLowerCase() || '/';
  return CATEGORY_PAGE_CONTENT[clean] || null;
}

/**
 * Returns "Open now · until 8:00 PM", "Closed · opens 10:00 AM" or null,
 * computed in Ottawa time from an openingHours string such as
 * "Monday: 10:00 AM - 8:00 PM, Tuesday: Closed, ...".
 * Client-side only (depends on the current time).
 */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function toMinutes(t: string): number | null {
  const m = t.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10) % 12;
  if (m[3].toUpperCase() === 'PM') h += 12;
  return h * 60 + parseInt(m[2], 10);
}

export function getOpenStatus(openingHours: string | undefined | null, now: Date = new Date()): { open: boolean; label: string } | null {
  if (!openingHours || typeof openingHours !== 'string') return null;
  const byDay: Record<string, string> = {};
  for (const part of openingHours.split(/,\s*(?=(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday):)/)) {
    const m = part.match(/^(\w+day):\s*(.+)$/);
    if (m) byDay[m[1]] = m[2].trim();
  }
  if (Object.keys(byDay).length === 0) return null;

  let ottawa: Date;
  try {
    ottawa = new Date(now.toLocaleString('en-US', { timeZone: 'America/Toronto' }));
  } catch {
    ottawa = now;
  }
  const dayIdx = ottawa.getDay();
  const minutesNow = ottawa.getHours() * 60 + ottawa.getMinutes();

  const ranges = (day: string) => {
    const v = byDay[day];
    if (!v || /closed/i.test(v)) return [] as [number, number, string][];
    if (/24 hours/i.test(v)) return [[0, 24 * 60, '24 hours']] as [number, number, string][];
    return v.split('&').map((r) => {
      const [a, b] = r.split(' - ');
      const s = toMinutes(a || '');
      const e = toMinutes(b || '');
      if (s === null || e === null) return null;
      return [s, e <= s ? e + 24 * 60 : e, (b || '').trim()] as [number, number, string];
    }).filter(Boolean) as [number, number, string][];
  };

  if (byDay[DAYS[dayIdx]] && /24 hours/i.test(byDay[DAYS[dayIdx]])) return { open: true, label: 'Open 24 hours' };

  // Still open from yesterday's overnight range?
  for (const [s, e, end] of ranges(DAYS[(dayIdx + 6) % 7])) {
    if (e > 24 * 60 && minutesNow + 24 * 60 >= s && minutesNow + 24 * 60 < e) return { open: true, label: `Open now · until ${end}` };
  }
  const today = ranges(DAYS[dayIdx]);
  for (const [s, e, end] of today) {
    if (minutesNow >= s && minutesNow < e) return { open: true, label: `Open now · until ${end}` };
  }
  const laterToday = today.find(([s]) => s > minutesNow);
  if (laterToday) {
    const startText = (byDay[DAYS[dayIdx]].split('&').find((r) => toMinutes(r.split(' - ')[0] || '') === laterToday[0]) || '').split(' - ')[0].trim();
    return { open: false, label: `Closed · opens ${startText}` };
  }
  for (let i = 1; i <= 7; i++) {
    const d = DAYS[(dayIdx + i) % 7];
    const r = ranges(d);
    if (r.length) {
      const startText = (byDay[d].split('&')[0] || '').split(' - ')[0].trim();
      return { open: false, label: `Closed · opens ${i === 1 ? 'tomorrow' : d.slice(0, 3)} ${startText}` };
    }
  }
  return null;
}

const toMillis = (v: any): number => {
  if (!v) return 0;
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
  if (typeof v === 'string') {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : 0;
  }
  if (v instanceof Date) return v.getTime();
  if (typeof v.toMillis === 'function') return v.toMillis();
  const secs = v.seconds ?? v._seconds;
  return typeof secs === 'number' ? secs * 1000 : 0;
};

/** Most recent date any listing in the list was verified or updated, or null. */
export function getListingsLastUpdated(listings: any[] | undefined | null): Date | null {
  let max = 0;
  for (const l of listings || []) {
    if (!l) continue;
    max = Math.max(max, toMillis(l.contactVerifiedAt), toMillis(l.contentUpdatedAt), toMillis(l.updatedAt));
  }
  // Ignore future or missing dates.
  if (!max || max > Date.now() + 86400000) return null;
  return new Date(max);
}

/** "Updated November 2026" label for a category page. */
export function formatUpdatedLabel(date: Date | null): string {
  if (!date) return '';
  return `Updated ${date.toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'America/Toronto' })}`;
}

/** Short subtitles for Browse sections on pages without their own browse texts. */
export const BROWSE_DEFAULT_TEXTS = {
  location: 'Find fully halal restaurants in other parts of Ottawa.',
  foodStyle: 'Browse fully halal restaurants in Ottawa by what you want to eat.',
  cuisine: 'Browse fully halal restaurants in Ottawa by cuisine.',
};
