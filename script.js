// ==========================================
        // 1. CONFIGURATION (ตั้งค่า Google Sheets)
        // ==========================================
        const SHEET_ID = '1acQAhdTTvF0QyWsTiSB3XAe5LHXqSMzeGUF9_FRqATM'; 
        const SHEET_NAME = 'Sheet1'; 

        // ==========================================
        // 2. AUTO-CATEGORIZER (ฟังก์ชันจัดหมวดหมู่อัตโนมัติ)
        // ==========================================
        function autoCategorize(merchant, sheetCategory) {
            if (sheetCategory && sheetCategory.toLowerCase() !== 'expense' && sheetCategory !== 'ไม่ได้ระบุ') {
                return sheetCategory;
            }

            if (!merchant) return '💸 โอนเงิน/อื่นๆ';
            
            const m = merchant.toLowerCase();

            if (/ข้าว|อาหาร|ก๋วยเตี๋ยว|เครื่องดื่ม|กาแฟ|ชาบู|หมูกระทะ|คาเฟ่|cafe|coffee|เตี๋ยว|ไก่|หมู|ส้มตำ|ย่างเนย|kfc|mcdonald/.test(m)) {
                return '🍔 อาหาร/เครื่องดื่ม';
            }
            if (/7-11|เซเว่น|lotus|โลตัส|big c|lazada|shopee|mart|ช้อปปิ้ง|ซื้อของ|top|watsons/.test(m)) {
                return '🛒 ช้อปปิ้ง/ของใช้';
            }
            if (/ค่าไฟ|ค่าน้ำ|หอพัก|อินเทอร์เน็ต|ais|true|dtac|บิล|การไฟฟ้า|การประปา/.test(m)) {
                return '🧾 บิล/สาธารณูปโภค';
            }
            if (/น้ำมัน|ปตท|ptt|บางจาก|shell|grab|bolt|เดินทาง|bts|mrt|วิน/.test(m)) {
                return '🚗 เดินทาง/พาหนะ';
            }
            if (/หนังสือ|เครื่องเขียน|ปริ้น|ถ่ายเอกสาร|การศึกษา|b2s|มข|kku/.test(m)) {
                return '📚 การศึกษา';
            }
            if (/ยา|โรงพยาบาล|คลินิก|ฟัน|หมอ/.test(m)) {
                return '💊 สุขภาพ';
            }

            return '💸 โอนเงิน/อื่นๆ';
        }

        let trendChartObj, categoryChartObj;

        // ==========================================
        // 3. CORE FUNCTIONS
        // ==========================================
        async function fetchData() {
            const btn = document.querySelector('button');
            const statusIndicator = document.getElementById('status-indicator');
            const originalText = btn.innerHTML;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังดึงข้อมูล...';

            try {
                statusIndicator.className = "flex items-center justify-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/30 rounded-full text-green-400 text-sm grow md:grow-0";
                statusIndicator.innerHTML = '<div class="w-2 h-2 rounded-full bg-green-500 pulse"></div> Sheet Connected';

                const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${SHEET_NAME}`;
                const response = await fetch(url);
                const text = await response.text();
                
                if (text.trim().startsWith('<')) {
                    throw new Error("Access Denied: ตรวจพบหน้าเว็บ HTML กรุณาตรวจสอบว่าเปิดแชร์ Google Sheets เป็น 'ทุกคนที่มีลิงก์' แล้วหรือไม่");
                }

                const startIdx = text.indexOf('{');
                const endIdx = text.lastIndexOf('}');
                
                if (startIdx === -1 || endIdx === -1) {
                    throw new Error("Invalid response format.");
                }

                const jsonString = text.substring(startIdx, endIdx + 1);
                const json = JSON.parse(jsonString);

                if (json.status === "error") {
                    throw new Error(json.errors[0]?.message || "Google API Error");
                }

                const getVal = (cell) => cell ? (cell.f || cell.v || '') : '';

                let data = json.table.rows.map(row => {
                    const merchantName = getVal(row.c[3]);
                    const sheetCategory = getVal(row.c[4]);
                    
                    return {
                        date: getVal(row.c[0]),
                        time: getVal(row.c[1]),
                        amount: row.c[2] ? parseFloat(row.c[2].v) : 0,
                        merchant: merchantName,
                        category: autoCategorize(merchantName, sheetCategory),
                        ref_no: getVal(row.c[5]) || 'NO_REF'
                    };
                });

                data = data.filter(item => item.date !== '' && item.date.toLowerCase() !== 'date' && item.date !== 'วันที่');
                processData(data);

            } catch (error) {
                console.error("Error fetching data:", error);
                
                statusIndicator.className = "flex items-center justify-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-full text-red-400 text-sm grow md:grow-0";
                statusIndicator.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> Error Connection';

                alert(`เกิดข้อผิดพลาดในการดึงข้อมูล!\n\nข้อความระบบ: ${error.message}\n\nคำแนะนำ:\n1. ลองเช็คสิทธิ์การแชร์ชีตอีกครั้ง (ต้องเป็น Anyone with the link)\n2. ตรวจสอบ SHEET_ID ว่าถูกต้องครบถ้วนไหม`);
                
                processData([]);
            } finally {
                btn.innerHTML = originalText;
            }
        }

        function processData(allData) {
            const today = new Date();
            const yyyy = today.getFullYear();
            const mm = String(today.getMonth() + 1).padStart(2, '0');
            const dd = String(today.getDate()).padStart(2, '0');
            
            const todayString = `${yyyy}-${mm}-${dd}`;
            const currentMonthString = `${yyyy}-${mm}`; // เช่น "2026-03"

            // ⚡️ กรองข้อมูลเฉพาะ "เดือนนี้" สำหรับคำนวณ KPI และกราฟ
            const currentMonthData = allData.filter(item => item.date.startsWith(currentMonthString));

            // คำนวณยอดต่างๆ โดยอิงจากยอดของ "เดือนนี้" เท่านั้น
            const monthTotalAmount = currentMonthData.reduce((sum, item) => sum + item.amount, 0);
            const monthTotalSlips = currentMonthData.length;
            
            // ยอดของ "วันนี้" (หาวันนี้จากข้อมูลทั้งหมด)
            const todayAmount = allData.filter(item => item.date === todayString).reduce((sum, item) => sum + item.amount, 0);

            // เฉลี่ยต่อวัน (ในเดือนนี้)
            const uniqueDays = new Set(currentMonthData.map(item => item.date)).size;
            const avgPerDay = uniqueDays > 0 ? (monthTotalAmount / uniqueDays) : 0;
            
            // ยอดจ่ายหนักสุด (ในเดือนนี้)
            let maxExpense = 0;
            let maxMerchant = "-";
            if (currentMonthData.length > 0) {
                const maxItem = currentMonthData.reduce((prev, current) => (prev.amount > current.amount) ? prev : current);
                maxExpense = maxItem.amount;
                maxMerchant = maxItem.merchant;
            }

            // สรุปหมวดหมู่ (ในเดือนนี้)
            const categorySums = {};
            currentMonthData.forEach(item => {
                categorySums[item.category] = (categorySums[item.category] || 0) + item.amount;
            });
            const topCategory = Object.keys(categorySums).length > 0 ? Object.keys(categorySums).reduce((a, b) => categorySums[a] > categorySums[b] ? a : b) : '-';

            // นำตัวเลขของเดือนนี้ไปแสดงผล
            animateValue("kpi-total", 0, monthTotalAmount, 1000, true);
            animateValue("kpi-today", 0, todayAmount, 1000, true);
            animateValue("kpi-avg", 0, avgPerDay, 1000, true);
            animateValue("kpi-count", 0, monthTotalSlips, 1000, false);
            animateValue("kpi-max", 0, maxExpense, 1000, true);
            
            document.getElementById('kpi-max-merchant').innerHTML = `<i class="fa-solid fa-shop"></i> จ่ายให้: <span class="text-white">${maxMerchant}</span>`;

            if (topCategory !== '-') {
                document.getElementById('kpi-top-category').innerHTML = `${topCategory} <span class="text-sm font-normal text-gray-400 block lg:inline">(฿${categorySums[topCategory].toLocaleString()})</span>`;
            } else {
                document.getElementById('kpi-top-category').innerHTML = '-';
            }
            
            const now = new Date();
            document.getElementById('kpi-last-update').innerText = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')} น.`;

            // ส่งข้อมูล "เฉพาะเดือนนี้" ไปวาดกราฟ (ให้กราฟไม่รกและอิงตามเดือนปัจจุบัน)
            updateCharts(currentMonthData, categorySums);
            
            // ⚡️ ส่งข้อมูล "ทั้งหมดตั้งแต่เริ่มใช้" ไปลงตารางด้านล่าง (ดูประวัติเก่าได้)
            updateTable(allData);
        }

        function updateTable(data) {
            const tbody = document.getElementById('table-body');
            tbody.innerHTML = '';
            
            const sortedData = [...data].sort((a, b) => new Date(b.date + 'T' + b.time) - new Date(a.date + 'T' + a.time));

            sortedData.forEach((row, index) => {
                setTimeout(() => {
                    const statusHtml = row.ref_no === "NO_REF" 
                        ? `<span class="px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded-md text-xs border border-yellow-500/30 whitespace-nowrap"><i class="fa-solid fa-triangle-exclamation"></i> รอตรวจสอบ</span>`
                        : `<span class="px-2 py-1 bg-green-500/20 text-green-400 rounded-md text-xs border border-green-500/30 whitespace-nowrap"><i class="fa-solid fa-check"></i> บันทึกแล้ว</span>`;

                    const tr = document.createElement('tr');
                    tr.className = "animate-fade-in";
                    tr.innerHTML = `
                        <td class="px-4 lg:px-6 py-4 whitespace-nowrap"><i class="fa-regular fa-calendar text-gray-500 mr-2"></i>${row.date}</td>
                        <td class="px-4 lg:px-6 py-4 whitespace-nowrap"><i class="fa-regular fa-clock text-gray-500 mr-2"></i>${row.time}</td>
                        <td class="px-4 lg:px-6 py-4 font-bold text-white whitespace-nowrap">฿${row.amount.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                        <td class="px-4 lg:px-6 py-4 max-w-[200px] truncate" title="${row.merchant}">${row.merchant}</td>
                        <td class="px-4 lg:px-6 py-4 text-gray-300 whitespace-nowrap">${row.category}</td>
                        <td class="px-4 lg:px-6 py-4 text-center">${statusHtml}</td>
                    `;
                    tbody.appendChild(tr);
                }, index * 100);
            });
        }

        // ==========================================
        // 4. CHARTS CONFIGURATION (Chart.js)
        // ==========================================
        function updateCharts(data, catData) {
            const dateSums = {};
            const sortedData = [...data].sort((a, b) => new Date(a.date) - new Date(b.date));
            sortedData.forEach(item => {
                const shortDate = item.date.substring(5); 
                dateSums[shortDate] = (dateSums[shortDate] || 0) + item.amount;
            });

            Chart.defaults.color = '#888';
            Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.05)';
            Chart.defaults.font.family = "'Kanit', sans-serif";

            const ctxTrend = document.getElementById('trendChart').getContext('2d');
            let gradient = ctxTrend.createLinearGradient(0, 0, 0, 400);
            gradient.addColorStop(0, 'rgba(165, 28, 48, 0.5)');
            gradient.addColorStop(1, 'rgba(165, 28, 48, 0.0)');

            if(trendChartObj) trendChartObj.destroy();
            trendChartObj = new Chart(ctxTrend, {
                type: 'line',
                data: {
                    labels: Object.keys(dateSums),
                    datasets: [{
                        label: 'ยอดใช้จ่าย (บาท)',
                        data: Object.values(dateSums),
                        borderColor: '#ff4d4d',
                        backgroundColor: gradient,
                        borderWidth: 2,
                        pointBackgroundColor: '#0a0a0a',
                        pointBorderColor: '#ff4d4d',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        fill: true,
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' } },
                        x: { grid: { display: false } }
                    }
                }
            });

            const ctxCat = document.getElementById('categoryChart').getContext('2d');
            if(categoryChartObj) categoryChartObj.destroy();
            categoryChartObj = new Chart(ctxCat, {
                type: 'doughnut',
                data: {
                    labels: Object.keys(catData),
                    datasets: [{
                        data: Object.values(catData),
                        backgroundColor: ['#A51C30', '#ff4d4d', '#ff8080', '#4A0B14', '#2a2a2a', '#444444'],
                        borderWidth: 0,
                        hoverOffset: 10
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '75%',
                    plugins: {
                        legend: { position: 'bottom', labels: { color: '#ccc', usePointStyle: true, padding: 20 } }
                    }
                }
            });
        }

        // ==========================================
        // 5. UTILITIES (แอนิเมชันตัวเลข)
        // ==========================================
        function animateValue(id, start, end, duration, isCurrency) {
            const obj = document.getElementById(id);
            if (!obj) return;
            let startTimestamp = null;
            const step = (timestamp) => {
                if (!startTimestamp) startTimestamp = timestamp;
                const progress = Math.min((timestamp - startTimestamp) / duration, 1);
                const easeOut = progress * (2 - progress);
                const current = Math.floor(easeOut * (end - start) + start);
                
                if(isCurrency) {
                    obj.innerHTML = current.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
                } else {
                    obj.innerHTML = current.toLocaleString();
                }
                
                if (progress < 1) {
                    window.requestAnimationFrame(step);
                } else {
                    obj.innerHTML = isCurrency ? end.toLocaleString(undefined, {minimumFractionDigits: 2}) : end.toLocaleString();
                }
            };
            window.requestAnimationFrame(step);
        }

        window.onload = () => {
            fetchData();
        };