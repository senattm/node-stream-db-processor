const fs = require("fs");
const readline = require("readline");
const Database = require("./db");

const BATCH_SIZE = 5000;

function mem(label) {
  const m = process.memoryUsage();
  const byteToMB = (n) => (n / 1024 / 1024).toFixed(1);
  console.log(
    `[MEM ${label}] rss=${byteToMB(m.rss)}MB heapUsed=${byteToMB(m.heapUsed)}MB`
  );
}

const firstNames = [
  "Ahmet", "Mehmet", "Ayşe", "Fatma", "Ali", "Veli", "Zeynep", "Can",
  "Cem", "Deniz", "Ece", "Furkan", "Gül", "Hasan", "İrem", "Kaan",
  "Lale", "Murat", "Nur", "Oğuz", "Pınar", "Selin", "Tuna", "Ufuk",
];
const lastNames = [
  "Yılmaz", "Kaya", "Demir", "Şahin", "Çelik", "Yıldız", "Aydın", "Öztürk",
  "Arslan", "Doğan", "Kılıç", "Aslan", "Polat", "Özkan", "Erdoğan", "Çetin",
];
const cities = ["İstanbul", "Ankara", "İzmir", "Bursa", "Antalya", "Adana"];

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[randInt(0, arr.length - 1)];
const trToEn = (text) =>
  text
    .toLowerCase()
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");

function randomDate() {
  const year = randInt(1960, 2005);
  const month = randInt(1, 12);
  const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month === 2 && ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0))
    days[1] = 29;
  return `${year}-${String(month).padStart(2, "0")}-${String(
    randInt(1, days[month - 1])
  ).padStart(2, "0")}`;
}

function randomPhone() {
  return `05${randInt(30, 55)}${randInt(100, 999)}${randInt(1000, 9999)}`;
}

async function generateCsv() {
  mem("YAZMA BAŞLANGIÇ");

  const ws = fs.createWriteStream("data.csv", { encoding: "utf8" });
  ws.write("id,firstName,lastName,email,phone,birthDate,city,salary\n");

  for (let i = 1; i <= 1000000; i++) {
    const fn = pick(firstNames);
    const ln = pick(lastNames);
    const row = `${i},${fn},${ln},${trToEn(fn)}.${trToEn(
      ln
    )}${i}@hotmail.com,${randomPhone()},${randomDate()},${pick(
      cities
    )},${randInt(10000, 100000)}\n`;

    if (!ws.write(row)) {
      await new Promise((r) => ws.once("drain", r));
    }

    if (i % 250000 === 0) {
      console.log(` ${i} satır yazıldı.`);
    }
  }

  ws.end();
  await new Promise((r) => ws.on("finish", r));
  mem("YAZMA BİTİŞ");
}

async function streamReadAndInsert(db) {
  console.log("\nOkuma ve kayıt yapılıyor.");
  const totalStart = Date.now();
  mem("OKUMA BAŞLANGIÇ");

  const rs = fs.createReadStream("data.csv", { encoding: "utf8" });
  const rl = readline.createInterface({ input: rs, crlfDelay: Infinity });

  let buffer = [];
  let totalRead = 0;
  let batchNo = 0;
  let isHeader = true;

  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (!line.trim()) continue;

    buffer.push(line);
    totalRead++;

    if (buffer.length === BATCH_SIZE) {
      batchNo++;
      const bStart = Date.now();

      await db.insertBatch(buffer);

      const bEnd = Date.now();
      const bTime = (bEnd - bStart) / 1000;
      console.log(
        ` Batch #${batchNo} | ${totalRead} satır | Süre: ${bTime.toFixed(
          3
        )}s | Hız: ${Math.round(BATCH_SIZE / bTime)} satır/sn`
      );

      buffer = [];
    }
  }

  if (buffer.length > 0) {
    batchNo++;
    await db.insertBatch(buffer);
    console.log(` Buffer: ${buffer.length} satır.`);
  }

  const totalTimeSec = (Date.now() - totalStart) / 1000;
  console.log(`Toplam Satır: ${totalRead}`);
  console.log(`Toplam Süre: ${totalTimeSec.toFixed(2)} sn`);
  console.log(
    `Ortalama Hız: ${Math.round(totalRead / totalTimeSec)} satır/sn`
  );

  return totalRead;
}

async function run() {
  const db = require("./db"); 
  db.connect("users.db");    

  try {
    await db.setupTable();    
    await generateCsv();

    const totalRows = await streamReadAndInsert(db); 
    console.log(`\nToplam ${totalRows} kayıt veritabanına işlendi.`);

    await db.createIndexes();

    mem("FİNAL");
  } catch (err) {
    console.error("Hata:", err);
  } finally {
    await db.closeConnection(); 
    console.log("Veritabanı bağlantısı kapatıldı.");
  }
}
run();