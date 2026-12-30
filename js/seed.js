// Starter item master for a parchuni / kirana store (rashan, masale, tel-ghee, packaged, safai, puja, sabzi...).
// Prices & GST are SAMPLE values - shopkeeper edits them in "Samaan". GST rates change: confirm with your CA.
// Bump SEED_VERSION when adding items; store.js merges only the *missing* ids into existing shops.
export const SEED_VERSION = 2;

const I = (cat, id, name, aliases, unit, price, cost, gst, hsn, stock, min) =>
  ({ id: 'i_' + id, name, aliases, unit, price, cost, gst, hsn, stock, min, barcode: '', cat });

export const CATEGORIES = ['Anaaj/Atta', 'Daal/Kathol', 'Masale', 'Tel/Ghee', 'Cheeni/Chai', 'Packaged', 'Biscuit/Snacks', 'Drinks', 'Dairy/Anda', 'Sabzi/Phal', 'Dry fruit', 'Safai', 'Personal care', 'Puja', 'Stationery', 'Misc'];

export const SEED_ITEMS = [
  // ---- Anaaj / Atta ----
  I('Anaaj/Atta', 'chawal', 'Chawal', ['rice', 'चावल', 'chaval', 'chaawal', 'chwal'], 'kg', 60, 50, 0, '1006', 100, 20),
  I('Anaaj/Atta', 'basmati', 'Basmati Chawal', ['basmati', 'बासमती', 'basmati rice', 'basmati chaval'], 'kg', 110, 95, 0, '1006', 40, 10),
  I('Anaaj/Atta', 'sela', 'Sela Chawal', ['sela', 'sella', 'सेला', 'sela chaval', 'mota chawal'], 'kg', 70, 60, 0, '1006', 30, 10),
  I('Anaaj/Atta', 'poha', 'Poha', ['पोहा', 'chiwda', 'chura', 'चूड़ा'], 'kg', 60, 50, 0, '1904', 20, 5),
  I('Anaaj/Atta', 'atta', 'Atta', ['aata', 'आटा', 'gehu ka atta', 'gehun ka atta', 'wheat flour', 'gehu atta'], 'kg', 40, 34, 0, '1101', 120, 25),
  I('Anaaj/Atta', 'maida', 'Maida', ['मैदा', 'maida flour'], 'kg', 45, 38, 0, '1101', 25, 5),
  I('Anaaj/Atta', 'suji', 'Suji', ['sooji', 'सूजी', 'rava', 'rawa', 'रवा', 'semolina'], 'kg', 50, 42, 0, '1103', 25, 5),
  I('Anaaj/Atta', 'besan', 'Besan', ['बेसन', 'gram flour', 'chane ka atta'], 'kg', 95, 82, 0, '1106', 25, 5),
  I('Anaaj/Atta', 'dalia', 'Dalia', ['daliya', 'दलिया', 'broken wheat'], 'kg', 60, 50, 0, '1104', 15, 4),
  I('Anaaj/Atta', 'bajra', 'Bajra', ['बाजरा', 'bajre ka atta'], 'kg', 45, 38, 0, '1008', 15, 4),
  I('Anaaj/Atta', 'jowar', 'Jowar', ['jwar', 'ज्वार', 'jowar atta'], 'kg', 50, 42, 0, '1007', 15, 4),
  I('Anaaj/Atta', 'makka', 'Makka Atta', ['makai atta', 'makki ka atta', 'मक्का आटा', 'makka', 'makai'], 'kg', 45, 38, 0, '1102', 15, 4),
  I('Anaaj/Atta', 'sabudana', 'Sabudana', ['साबूदाना', 'sago', 'sabu dana'], 'kg', 90, 78, 5, '1903', 15, 4),
  I('Anaaj/Atta', 'murmura', 'Murmura', ['kurmura', 'मुरमुरा', 'puffed rice', 'lai'], 'kg', 80, 68, 0, '1904', 10, 3),
  I('Anaaj/Atta', 'gehu', 'Gehu', ['gehun', 'गेहूं', 'wheat'], 'kg', 32, 27, 0, '1001', 40, 10),

  // ---- Daal / Kathol ----
  I('Daal/Kathol', 'daal', 'Daal', ['dal', 'दाल', 'dall'], 'kg', 120, 105, 0, '0713', 60, 10),
  I('Daal/Kathol', 'arhar', 'Arhar Daal', ['arhar', 'अरहर', 'tur dal', 'toor dal', 'tur daal', 'toor daal', 'तूर दाल'], 'kg', 150, 132, 0, '0713', 40, 8),
  I('Daal/Kathol', 'moong', 'Moong Daal', ['moong', 'मूंग दाल', 'mung dal', 'moong dhuli', 'dhuli moong'], 'kg', 130, 115, 0, '0713', 30, 6),
  I('Daal/Kathol', 'masoor', 'Masoor Daal', ['masoor', 'मसूर', 'masur dal', 'lal daal'], 'kg', 100, 88, 0, '0713', 30, 6),
  I('Daal/Kathol', 'chanadaal', 'Chana Daal', ['chana dal', 'चना दाल', 'channa daal'], 'kg', 105, 92, 0, '0713', 30, 6),
  I('Daal/Kathol', 'urad', 'Urad Daal', ['urad', 'उड़द', 'उड़द दाल', 'urad dhuli', 'kali daal'], 'kg', 140, 124, 0, '0713', 25, 5),
  I('Daal/Kathol', 'sabutmoong', 'Sabut Moong', ['hari moong', 'sabut mung', 'साबुत मूंग', 'moong sabut'], 'kg', 120, 105, 0, '0713', 15, 4),
  I('Daal/Kathol', 'rajma', 'Rajma', ['राजमा', 'rajmah', 'red kidney beans'], 'kg', 150, 132, 0, '0713', 15, 4),
  I('Daal/Kathol', 'kabuli', 'Kabuli Chana', ['chole', 'छोले', 'kabuli', 'safed chana', 'kabuli chane'], 'kg', 130, 114, 0, '0713', 20, 5),
  I('Daal/Kathol', 'kalachana', 'Kala Chana', ['काला चना', 'desi chana', 'bhuna chana', 'chana'], 'kg', 95, 82, 0, '0713', 20, 5),
  I('Daal/Kathol', 'matar', 'Sukha Matar', ['matar daal', 'मटर', 'dry matar', 'safed matar'], 'kg', 90, 78, 0, '0713', 15, 4),
  I('Daal/Kathol', 'lobia', 'Lobia', ['लोबिया', 'rongi', 'black eyed beans'], 'kg', 110, 96, 0, '0713', 10, 3),

  // ---- Masale ----
  I('Masale', 'namak', 'Namak', ['salt', 'नमक', 'tata namak', 'pisa namak', 'safed namak'], 'kg', 20, 16, 0, '2501', 40, 10),
  I('Masale', 'sendha', 'Sendha Namak', ['सेंधा नमक', 'rock salt', 'vrat ka namak', 'sendha'], 'kg', 60, 50, 0, '2501', 8, 2),
  I('Masale', 'kalanamak', 'Kala Namak', ['काला नमक', 'black salt'], 'pkt', 25, 20, 0, '2501', 20, 5),
  I('Masale', 'haldi', 'Haldi', ['हल्दी', 'turmeric', 'haldi powder', 'haldi pisi'], 'kg', 220, 190, 0, '0910', 10, 2),
  I('Masale', 'mirch', 'Lal Mirch', ['mirch', 'मिर्च', 'red chilli', 'mirchi', 'lal mirch powder', 'लाल मिर्च', 'mirch powder'], 'kg', 300, 260, 0, '0904', 10, 2),
  I('Masale', 'dhaniya', 'Dhaniya Powder', ['dhania', 'धनिया', 'dhaniya', 'coriander powder', 'dhaniya pisa', 'sabut dhaniya'], 'kg', 240, 205, 0, '0909', 10, 2),
  I('Masale', 'jeera', 'Jeera', ['zeera', 'जीरा', 'cumin', 'jira'], 'kg', 420, 370, 0, '0909', 8, 2),
  I('Masale', 'rai', 'Rai', ['राई', 'sarson dana', 'mustard seeds', 'rye'], 'kg', 120, 100, 0, '1207', 8, 2),
  I('Masale', 'methi', 'Methi Dana', ['मेथी', 'methi dane', 'fenugreek', 'methi'], 'kg', 140, 120, 0, '0909', 8, 2),
  I('Masale', 'ajwain', 'Ajwain', ['अजवाइन', 'ajwayan', 'carom'], 'kg', 300, 262, 0, '0909', 5, 1),
  I('Masale', 'saunf', 'Saunf', ['सौंफ', 'fennel', 'mouth freshener'], 'kg', 280, 245, 0, '0909', 8, 2),
  I('Masale', 'kalimirch', 'Kali Mirch', ['काली मिर्च', 'black pepper', 'gol mirch'], 'kg', 800, 700, 0, '0904', 4, 1),
  I('Masale', 'laung', 'Laung', ['लौंग', 'clove', 'long'], 'kg', 1100, 980, 0, '0907', 2, 0.5),
  I('Masale', 'dalchini', 'Dalchini', ['दालचीनी', 'cinnamon'], 'kg', 600, 520, 0, '0906', 2, 0.5),
  I('Masale', 'elaichi', 'Elaichi', ['इलायची', 'choti elaichi', 'cardamom', 'illaichi'], 'kg', 2800, 2500, 0, '0908', 1, 0.2),
  I('Masale', 'tejpatta', 'Tej Patta', ['तेज पत्ता', 'bay leaf', 'tejpata'], 'kg', 200, 170, 0, '0910', 2, 0.5),
  I('Masale', 'amchur', 'Amchur', ['आमचूर', 'dry mango powder', 'amchoor'], 'kg', 400, 350, 0, '0910', 3, 1),
  I('Masale', 'imli', 'Imli', ['इमली', 'tamarind'], 'kg', 160, 135, 0, '0813', 8, 2),
  I('Masale', 'garammasala', 'Garam Masala', ['गरम मसाला', 'garam masala packet', 'everest garam masala'], 'pkt', 45, 38, 5, '0910', 30, 8),
  I('Masale', 'sabjimasala', 'Sabji Masala', ['सब्जी मसाला', 'sabzi masala', 'kitchen king', 'meat masala'], 'pkt', 40, 33, 5, '0910', 25, 6),
  I('Masale', 'chaatmasala', 'Chaat Masala', ['चाट मसाला', 'chat masala'], 'pkt', 30, 24, 5, '0910', 20, 5),
  I('Masale', 'hing', 'Hing', ['हींग', 'asafoetida', 'heeng'], 'pkt', 20, 15, 5, '0910', 20, 5),
  I('Masale', 'kasuri', 'Kasuri Methi', ['कसूरी मेथी', 'kasoori methi'], 'pkt', 25, 20, 5, '0910', 15, 4),

  // ---- Tel / Ghee ----
  I('Tel/Ghee', 'tel', 'Sarson Tel', ['tel', 'तेल', 'oil', 'sarso tel', 'sarson ka tel', 'सरसों का तेल', 'kachi ghani', 'mustard oil'], 'l', 150, 135, 5, '1514', 40, 10),
  I('Tel/Ghee', 'refined', 'Refined Tel', ['refined oil', 'refined', 'soyabean tel', 'soybean oil', 'sunflower tel', 'sunflower oil', 'रिफाइंड', 'fortune', 'safola'], 'l', 140, 126, 5, '1507', 40, 10),
  I('Tel/Ghee', 'nariyaltel', 'Nariyal Tel', ['नारियल तेल', 'coconut oil', 'parachute', 'parachute tel'], 'btl', 95, 82, 18, '1513', 20, 5),
  I('Tel/Ghee', 'ghee', 'Ghee', ['घी', 'desi ghee', 'amul ghee', 'ghi'], 'kg', 600, 550, 5, '0405', 15, 3),
  I('Tel/Ghee', 'vanaspati', 'Vanaspati', ['dalda', 'डालडा', 'vanaspati ghee'], 'kg', 150, 132, 5, '1516', 10, 3),
  I('Tel/Ghee', 'butter', 'Butter', ['मक्खन', 'makkhan', 'amul butter'], 'pkt', 58, 52, 5, '0405', 20, 5),

  // ---- Cheeni / Chai ----
  I('Cheeni/Chai', 'cheeni', 'Cheeni', ['chini', 'sugar', 'चीनी', 'shakkar', 'शक्कर', 'cheni'], 'kg', 45, 40, 5, '1701', 80, 20),
  I('Cheeni/Chai', 'gud', 'Gud', ['गुड़', 'jaggery', 'gur'], 'kg', 60, 50, 0, '1701', 20, 5),
  I('Cheeni/Chai', 'mishri', 'Mishri', ['मिश्री', 'rock sugar', 'khand'], 'kg', 160, 140, 5, '1701', 5, 1),
  I('Cheeni/Chai', 'chaipatti', 'Chai Patti', ['chai', 'चाय', 'tea', 'chaipatti', 'chai patta', 'चाय पत्ती', 'tata tea', 'red label', 'taj mahal tea'], 'kg', 400, 350, 5, '0902', 15, 3),
  I('Cheeni/Chai', 'coffee', 'Coffee', ['कॉफी', 'nescafe', 'coffee sachet', 'bru'], 'pkt', 10, 8, 18, '2101', 40, 10),
  I('Cheeni/Chai', 'bournvita', 'Bournvita', ['horlicks', 'बॉर्नविटा', 'health drink', 'complan'], 'pc', 250, 225, 18, '1901', 8, 2),

  // ---- Packaged ----
  I('Packaged', 'maggi', 'Maggi', ['मैगी', 'noodles', 'maggi noodles', 'yippee', 'nudals'], 'pkt', 14, 12, 5, '1902', 100, 24),
  I('Packaged', 'pasta', 'Pasta', ['पास्ता', 'macaroni', 'macroni'], 'pkt', 20, 16, 5, '1902', 20, 5),
  I('Packaged', 'papad', 'Papad', ['पापड़', 'papar'], 'pkt', 30, 24, 5, '1905', 20, 5),
  I('Packaged', 'achar', 'Achar', ['अचार', 'pickle', 'aam ka achar', 'nimbu ka achar'], 'pc', 80, 68, 5, '2001', 12, 3),
  I('Packaged', 'ketchup', 'Ketchup', ['sauce', 'tomato sauce', 'केचप', 'tomato ketchup'], 'btl', 110, 95, 5, '2103', 12, 3),
  I('Packaged', 'jam', 'Jam', ['जैम', 'fruit jam', 'kissan jam'], 'pc', 120, 104, 12, '2007', 8, 2),
  I('Packaged', 'bread', 'Bread', ['ब्रेड', 'double roti', 'pav bread', 'sandwich bread'], 'pkt', 40, 35, 0, '1905', 15, 5),
  I('Packaged', 'rusk', 'Rusk', ['रस्क', 'toast', 'cake rusk'], 'pkt', 30, 25, 5, '1905', 15, 4),

  // ---- Biscuit / Snacks ----
  I('Biscuit/Snacks', 'biscuit', 'Biscuit', ['biscut', 'बिस्किट', 'parle g', 'parleg', 'biskut', 'parle-g'], 'pkt', 10, 8.5, 5, '1905', 80, 20),
  I('Biscuit/Snacks', 'goodday', 'Good Day', ['gudday', 'good day biscuit', 'britannia good day'], 'pkt', 30, 25, 5, '1905', 20, 5),
  I('Biscuit/Snacks', 'mariegold', 'Marie Gold', ['marie', 'मैरी', 'marie biscuit'], 'pkt', 30, 25, 5, '1905', 20, 5),
  I('Biscuit/Snacks', 'hideseek', 'Hide and Seek', ['hide seek', 'hide n seek', 'choco biscuit'], 'pkt', 35, 29, 5, '1905', 15, 4),
  I('Biscuit/Snacks', 'lays', 'Lays', ['chips', 'चिप्स', 'lays chips', 'aloo chips', 'wafers'], 'pkt', 20, 16.5, 12, '2005', 40, 10),
  I('Biscuit/Snacks', 'kurkure', 'Kurkure', ['कुरकुरे', 'kurkure packet'], 'pkt', 20, 16.5, 12, '1904', 40, 10),
  I('Biscuit/Snacks', 'namkeen', 'Namkeen', ['नमकीन', 'mixture', 'haldiram namkeen', 'moong dal namkeen'], 'pkt', 10, 8, 12, '2106', 40, 10),
  I('Biscuit/Snacks', 'bhujia', 'Bhujia', ['भुजिया', 'aloo bhujia', 'sev', 'bikaneri bhujia'], 'kg', 220, 190, 12, '2106', 8, 2),
  I('Biscuit/Snacks', 'chocolate', 'Chocolate', ['चॉकलेट', 'dairy milk', 'choclate', 'kitkat', 'five star'], 'pc', 10, 8.3, 18, '1806', 50, 12),
  I('Biscuit/Snacks', 'toffee', 'Toffee', ['टॉफी', 'candy', 'goli', 'pulse', 'eclairs', 'mango bite'], 'pc', 1, 0.8, 18, '1704', 300, 60),
  I('Biscuit/Snacks', 'mungfali', 'Mungfali', ['मूंगफली', 'peanut', 'peanuts', 'moongphali', 'singdana'], 'kg', 130, 112, 0, '1202', 15, 4),

  // ---- Drinks ----
  I('Drinks', 'coldrink', 'Cold Drink', ['coldrink', 'cola', 'pepsi', 'coke', 'thums up', 'कोल्ड ड्रिंक', 'sprite', 'fanta', 'limca', 'cold drinks'], 'btl', 40, 34, 40, '2202', 48, 12),
  I('Drinks', 'pani', 'Paani Bottle', ['pani', 'पानी', 'water bottle', 'bisleri', 'mineral water', 'water', 'paani'], 'btl', 20, 14, 18, '2201', 48, 12),
  I('Drinks', 'juice', 'Juice', ['जूस', 'frooti', 'maaza', 'slice', 'real juice', 'tetra juice', 'mango juice'], 'pc', 20, 16.5, 12, '2202', 30, 8),
  I('Drinks', 'roohafza', 'Rooh Afza', ['रूह अफज़ा', 'sharbat', 'शरबत', 'roohafza'], 'btl', 160, 140, 18, '2106', 8, 2),
  I('Drinks', 'glucond', 'Glucon-D', ['glucose', 'ग्लूकोज', 'glucon d', 'electral'], 'pkt', 30, 25, 18, '1702', 20, 5),

  // ---- Dairy / Anda ----
  I('Dairy/Anda', 'doodh', 'Doodh', ['dudh', 'दूध', 'milk', 'amul doodh', 'thaili doodh'], 'l', 56, 52, 0, '0401', 30, 10),
  I('Dairy/Anda', 'dahi', 'Dahi', ['दही', 'curd', 'yogurt', 'dahee'], 'kg', 70, 62, 0, '0403', 10, 3),
  I('Dairy/Anda', 'paneer', 'Paneer', ['पनीर', 'cottage cheese', 'panir'], 'kg', 380, 340, 0, '0406', 5, 1),
  I('Dairy/Anda', 'chaas', 'Chaas', ['छाछ', 'lassi', 'buttermilk', 'mattha'], 'pkt', 15, 12, 5, '0403', 15, 4),
  I('Dairy/Anda', 'anda', 'Anda', ['अंडा', 'egg', 'eggs', 'ande', 'अंडे'], 'pc', 7, 5.8, 0, '0407', 120, 30),

  // ---- Sabzi / Phal ----
  I('Sabzi/Phal', 'aloo', 'Aloo', ['आलू', 'potato', 'alu', 'aalu'], 'kg', 30, 24, 0, '0701', 60, 15),
  I('Sabzi/Phal', 'pyaaz', 'Pyaaz', ['pyaz', 'प्याज', 'onion', 'pyaj', 'pyaaj'], 'kg', 40, 32, 0, '0703', 60, 15),
  I('Sabzi/Phal', 'tamatar', 'Tamatar', ['टमाटर', 'tomato', 'tamater'], 'kg', 40, 32, 0, '0702', 30, 8),
  I('Sabzi/Phal', 'lahsun', 'Lahsun', ['लहसुन', 'garlic', 'lasun'], 'kg', 200, 170, 0, '0703', 10, 2),
  I('Sabzi/Phal', 'adrak', 'Adrak', ['अदरक', 'ginger', 'adrakh'], 'kg', 160, 135, 0, '0910', 8, 2),
  I('Sabzi/Phal', 'harimirch', 'Hari Mirch', ['हरी मिर्च', 'green chilli', 'hari mirchi', 'harii mirch'], 'kg', 80, 64, 0, '0709', 8, 2),
  I('Sabzi/Phal', 'nimbu', 'Nimbu', ['नींबू', 'lemon', 'lime', 'nimboo'], 'kg', 120, 98, 0, '0805', 6, 2),
  I('Sabzi/Phal', 'haradhaniya', 'Hara Dhaniya', ['हरा धनिया', 'dhaniya patta', 'dhania patti', 'coriander leaves'], 'pc', 10, 7, 0, '0709', 20, 5),
  I('Sabzi/Phal', 'gobhi', 'Gobhi', ['गोभी', 'phool gobhi', 'cauliflower', 'gobi', 'phulgobhi'], 'kg', 40, 32, 0, '0704', 15, 4),
  I('Sabzi/Phal', 'pattagobhi', 'Patta Gobhi', ['पत्ता गोभी', 'cabbage', 'band gobhi', 'patta gobi'], 'kg', 30, 24, 0, '0704', 10, 3),
  I('Sabzi/Phal', 'bhindi', 'Bhindi', ['भिंडी', 'ladyfinger', 'okra', 'bhindee'], 'kg', 50, 40, 0, '0709', 10, 3),
  I('Sabzi/Phal', 'baingan', 'Baingan', ['बैंगन', 'brinjal', 'eggplant', 'baigan'], 'kg', 40, 32, 0, '0709', 10, 3),
  I('Sabzi/Phal', 'lauki', 'Lauki', ['लौकी', 'ghiya', 'bottle gourd', 'lowkee'], 'kg', 35, 28, 0, '0709', 10, 3),
  I('Sabzi/Phal', 'gajar', 'Gajar', ['गाजर', 'carrot', 'gaajar'], 'kg', 40, 32, 0, '0706', 10, 3),
  I('Sabzi/Phal', 'palak', 'Palak', ['पालक', 'spinach', 'palak saag'], 'kg', 30, 22, 0, '0709', 6, 2),
  I('Sabzi/Phal', 'kheera', 'Kheera', ['खीरा', 'cucumber', 'kakdi', 'kheeera'], 'kg', 40, 32, 0, '0707', 8, 2),
  I('Sabzi/Phal', 'shimlamirch', 'Shimla Mirch', ['शिमला मिर्च', 'capsicum', 'simla mirch'], 'kg', 80, 66, 0, '0709', 6, 2),
  I('Sabzi/Phal', 'kela', 'Kela', ['केला', 'banana', 'bananas', 'kele'], 'dz', 60, 48, 0, '0803', 5, 2),
  I('Sabzi/Phal', 'seb', 'Seb', ['सेब', 'apple', 'saib', 'apples'], 'kg', 160, 135, 0, '0808', 8, 2),

  // ---- Dry fruit ----
  I('Dry fruit', 'kaju', 'Kaju', ['काजू', 'cashew', 'cashews', 'kaaju'], 'kg', 900, 800, 5, '0801', 3, 1),
  I('Dry fruit', 'badam', 'Badam', ['बादाम', 'almond', 'almonds', 'baadam'], 'kg', 850, 750, 5, '0802', 3, 1),
  I('Dry fruit', 'kishmish', 'Kishmish', ['किशमिश', 'raisin', 'raisins', 'munakka'], 'kg', 400, 350, 5, '0806', 3, 1),
  I('Dry fruit', 'pista', 'Pista', ['पिस्ता', 'pistachio', 'pistachios'], 'kg', 1200, 1080, 5, '0802', 2, 0.5),
  I('Dry fruit', 'akhrot', 'Akhrot', ['अखरोट', 'walnut', 'walnuts'], 'kg', 1000, 890, 5, '0802', 2, 0.5),
  I('Dry fruit', 'khajoor', 'Khajoor', ['खजूर', 'dates', 'khajur'], 'kg', 250, 215, 5, '0804', 4, 1),
  I('Dry fruit', 'makhana', 'Makhana', ['मखाना', 'fox nut', 'phool makhana'], 'kg', 900, 800, 5, '0802', 3, 1),
  I('Dry fruit', 'nariyal', 'Nariyal', ['नारियल', 'coconut', 'sookha nariyal', 'khopra'], 'pc', 35, 28, 0, '0801', 15, 4),

  // ---- Safai ----
  I('Safai', 'surf', 'Surf', ['detergent', 'सर्फ', 'washing powder', 'surf excel', 'kapde dhone ka powder', 'ariel', 'tide', 'wheel'], 'kg', 180, 160, 18, '3402', 25, 5),
  I('Safai', 'rin', 'Rin', ['रिन', 'kapda sabun', 'detergent bar', 'rin bar', 'wheel bar'], 'pc', 10, 8, 18, '3401', 40, 10),
  I('Safai', 'vim', 'Vim', ['विम', 'bartan sabun', 'dishwash', 'vim bar', 'bartan dhone ka sabun'], 'pc', 10, 8, 18, '3402', 40, 10),
  I('Safai', 'harpic', 'Harpic', ['हार्पिक', 'toilet cleaner', 'toilet safai'], 'btl', 95, 82, 18, '3402', 10, 3),
  I('Safai', 'phenyl', 'Phenyl', ['फिनायल', 'floor cleaner', 'phenol'], 'btl', 60, 50, 18, '3808', 10, 3),
  I('Safai', 'jhadu', 'Jhadu', ['झाड़ू', 'broom', 'jhaaru', 'jhadoo'], 'pc', 80, 62, 5, '9603', 8, 2),
  I('Safai', 'machhar', 'Machhar Coil', ['मच्छर', 'mosquito coil', 'good knight', 'machhar agarbatti', 'all out', 'mortein'], 'pkt', 40, 33, 18, '3808', 20, 5),
  I('Safai', 'tissue', 'Tissue Paper', ['tissue', 'टिशू', 'napkin', 'paper napkin'], 'pkt', 20, 15, 12, '4818', 12, 3),

  // ---- Personal care ----
  I('Personal care', 'sabun', 'Sabun', ['soap', 'साबुन', 'nahane ka sabun', 'lux', 'lifebuoy', 'dettol soap', 'santoor', 'cinthol', 'dove'], 'pc', 35, 30, 5, '3401', 50, 12),
  I('Personal care', 'toothpaste', 'Toothpaste', ['paste', 'colgate', 'टूथपेस्ट', 'manjan', 'pepsodent', 'close up', 'dant manjan'], 'pc', 95, 82, 18, '3306', 24, 6),
  I('Personal care', 'brush', 'Toothbrush', ['brush', 'ब्रश', 'tooth brush', 'dant brush'], 'pc', 20, 15, 18, '9603', 24, 6),
  I('Personal care', 'shampoo', 'Shampoo', ['शैम्पू', 'shampoo bottle', 'clinic plus', 'head and shoulders'], 'btl', 120, 102, 18, '3305', 10, 3),
  I('Personal care', 'shampoosachet', 'Shampoo Sachet', ['sachet', 'shampoo pouch', 'chik', 'sachets', 'shampoo packet'], 'pc', 2, 1.6, 18, '3305', 200, 50),
  I('Personal care', 'hairoil', 'Hair Oil', ['बालों का तेल', 'amla tel', 'sarson amla', 'bajaj almond'], 'btl', 70, 59, 18, '3305', 12, 3),
  I('Personal care', 'blade', 'Blade', ['ब्लेड', 'razor', 'shaving blade', 'gillette'], 'pc', 10, 8, 18, '8212', 40, 10),
  I('Personal care', 'pad', 'Sanitary Pad', ['पैड', 'whisper', 'stayfree', 'sanitary napkin'], 'pkt', 40, 34, 0, '9619', 15, 4),
  I('Personal care', 'powder', 'Talcum Powder', ['पाउडर', 'talc', 'ponds powder', 'baby powder', 'cuticura'], 'pc', 90, 76, 18, '3304', 8, 2),

  // ---- Puja ----
  I('Puja', 'agarbatti', 'Agarbatti', ['अगरबत्ती', 'incense', 'incense sticks', 'agarbati', 'cycle agarbatti'], 'pkt', 20, 15, 5, '3307', 40, 10),
  I('Puja', 'dhoop', 'Dhoop', ['धूप', 'dhoop batti', 'dhoop stick'], 'pkt', 20, 15, 5, '3307', 20, 5),
  I('Puja', 'kapoor', 'Kapoor', ['कपूर', 'camphor', 'kapur'], 'pkt', 20, 15, 5, '2914', 20, 5),
  I('Puja', 'machis', 'Machis', ['माचिस', 'matchbox', 'match box', 'diyasalai'], 'pc', 2, 1.6, 5, '3605', 100, 25),
  I('Puja', 'mombatti', 'Mombatti', ['मोमबत्ती', 'candle', 'candles'], 'pkt', 20, 15, 18, '3406', 20, 5),
  I('Puja', 'diya', 'Diya', ['दीया', 'diye', 'deepak', 'mitti ka diya'], 'pc', 5, 3, 5, '6912', 40, 10),
  I('Puja', 'havan', 'Havan Samagri', ['हवन सामग्री', 'havan', 'hawan samagri'], 'pkt', 40, 32, 5, '3307', 10, 3),
  I('Puja', 'mauli', 'Mauli', ['मौली', 'kalawa', 'raksha sutra', 'kalava'], 'pc', 10, 6, 5, '5607', 20, 5),

  // ---- Stationery ----
  I('Stationery', 'copy', 'Copy', ['कॉपी', 'notebook', 'note book', 'register', 'exercise book', 'kapi'], 'pc', 30, 24, 0, '4820', 40, 10),
  I('Stationery', 'pen', 'Pen', ['पेन', 'ball pen', 'cello pen', 'reynolds', 'pens'], 'pc', 10, 7, 18, '9608', 60, 15),
  I('Stationery', 'pencil', 'Pencil', ['पेंसिल', 'pensil', 'natraj pencil', 'apsara'], 'pc', 5, 3.5, 12, '9609', 60, 15),
  I('Stationery', 'rubber', 'Rubber', ['रबर', 'eraser', 'rubber eraser'], 'pc', 5, 3, 18, '4016', 40, 10),
  I('Stationery', 'fevicol', 'Fevicol', ['फेविकोल', 'gum', 'glue', 'fevi stick', 'gond'], 'pc', 15, 11, 18, '3506', 15, 4),
  I('Stationery', 'tape', 'Tape', ['टेप', 'cello tape', 'scotch tape', 'tape roll'], 'pc', 20, 14, 18, '3919', 15, 4),

  // ---- Misc ----
  I('Misc', 'polythene', 'Polythene', ['पॉलिथीन', 'thaili', 'carry bag', 'plastic bag', 'thaila', 'poly'], 'pkt', 40, 30, 18, '3923', 20, 5),
  I('Misc', 'foil', 'Foil Paper', ['foil', 'फॉयल', 'aluminium foil', 'silver paper'], 'pc', 80, 64, 18, '7607', 8, 2),
  I('Misc', 'battery', 'Battery', ['बैटरी', 'cell', 'सेल', 'pencil cell', 'duracell', 'eveready'], 'pc', 10, 7, 18, '8506', 40, 10),
  I('Misc', 'bulb', 'Bulb', ['बल्ब', 'led bulb', 'bijli ka bulb', 'light bulb'], 'pc', 90, 70, 12, '8539', 10, 3),
  I('Misc', 'dori', 'Dori', ['डोरी', 'rassi', 'rope', 'sutli', 'twine'], 'pc', 20, 14, 18, '5607', 10, 3),
];
