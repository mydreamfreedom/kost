/* daftar-admin.js v1 — menu "Pendaftar" di panel admin. Dimuat dari index.html setelah skrip utama. */
(function () {
  const PTAB = 'pendaftar';
  let PD = null, LOADING = false;
  const orig = drawAdmin;
  const jumlahBaru = () => PD ? PD.pendaftar.filter(x => x.status === 'Baru').length : 0;
  const waktuId = s => { const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/.exec(s || ''); return m ? tgl(m[1]) + ' ' + m[2] : (s || '-'); };
  const call = (action, data) => api(action, Object.assign({ session: SES }, data));

  drawAdmin = function () {
    const keep = TAB; if (keep === PTAB) TAB = 'ringkas';
    try { orig(); } finally { TAB = keep; }
    const bar = document.querySelector('.tabs'); if (!bar) return;
    const b = document.createElement('button');
    b.textContent = 'Pendaftar' + (jumlahBaru() ? ' (' + jumlahBaru() + ')' : '');
    b.onclick = () => { TAB = PTAB; drawAdmin(); };
    bar.insertBefore(b, bar.querySelector('button.sec'));
    if (TAB === PTAB) { bar.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); render(); }
    if (!PD && !LOADING) muat();
  };
  async function muat() {
    LOADING = true;
    try { PD = await call('daftarAdmin', {}); } catch (e) { toast(e.message); LOADING = false; return; }
    LOADING = false;
    if (document.querySelector('.tabs')) drawAdmin();
  }
  window.pdMuat = async () => { PD = null; busyOn('Memuat…'); try { PD = await call('daftarAdmin', {}); } catch (e) { toast(e.message); } finally { busyOff(); } drawAdmin(); };

  const info = (k, v) => v ? `<div><span class="mut">${k}:</span> ${esc(v)}</div>` : '';
  function kartu(p) {
    const B = { Baru: ['b-warn', 'Baru, tentukan kamar'], Ditagih: ['b-blue', 'Menunggu pembayaran'], Aktif: ['b-ok', 'Sudah bayar'], Ditolak: ['b-bad', 'Ditolak'], Kedaluwarsa: ['b-gray', 'Kedaluwarsa'], Batal: ['b-gray', 'Dibatalkan'] }[p.status] || ['b-gray', p.status];
    const wa = waNum(p.hp), dar = waNum(p.darurat_hp);
    let act = '';
    if (p.status === 'Baru') act = `<button class="sm" onclick="pdTerbitDlg('${p.pendaftar_id}')">Tentukan kamar &amp; terbitkan tagihan</button><button class="sm sec" onclick="pdTolak('${p.pendaftar_id}')">Tolak</button>`;
    if (p.status === 'Ditagih') act = `<button class="sm" onclick="pdKirim('${p.pendaftar_id}')">Kirim ulang tagihan via WA</button><button class="sm sec" onclick="pdBatal('${p.pendaftar_id}')">Batalkan</button>`;
    const kondisi = p.status === 'Ditagih' ? `<div class="${p.menunggu ? 'ok' : 'warn'}" style="margin:8px 0 0">${p.menunggu ? '💬 Ada pembayaran menunggu konfirmasi (tab Konfirmasi).' : '⏳ Belum membayar. Batas ' + waktuId(p.batas) + '.'} Sisa tagihan ${rp(p.sisa)}.</div>` : '';
    const detail = ['Baru', 'Ditagih'].includes(p.status);
    return `<div class="card"><div class="row"><b>${esc(p.nama)}</b><span class="badge ${B[0]}">${B[1]}</span></div>
      <div class="mut">${esc(p.lokasi)} • rencana masuk ${tgl(p.tanggal_masuk)} • daftar ${waktuId(p.waktu)}${p.alasan ? '<br>Alasan: ' + esc(p.alasan) : ''}</div>
      ${detail ? `<div style="margin-top:8px;font-size:14px">${info('Tujuan', p.tujuan + ' • ' + p.pekerjaan + (p.tempat_kerja ? ' (' + p.tempat_kerja + ')' : ''))}${info('WhatsApp', p.hp)}${info('NIK', p.nik)}${info('Alamat KTP', p.alamat_ktp)}${info('Asal daerah', p.asal_daerah)}${info('Darurat', p.darurat_nama + ' (' + p.darurat_hubungan + ') ' + p.darurat_hp)}</div>
      <div class="actions"><a class="btn sm sec" style="text-decoration:none" target="_blank" rel="noopener" href="${esc(p.ktp_url)}">🪪 Lihat KTP</a><a class="btn sm sec" style="text-decoration:none" target="_blank" rel="noopener" href="${esc(p.ttd_url)}">✍️ Tanda tangan</a><button class="sm sec" onclick="bukaWA('${wa}','Halo ${esc(p.nama).replace(/'/g, '')}, kami dari ${esc(AD.nama_usaha || 'Kost')} terkait pendaftaran kost Anda 🙏')">Chat WA</button></div>` : ''}
      ${kondisi}${act ? `<div class="actions">${act}</div>` : ''}</div>`;
  }
  function render() {
    const box = $('#tab'); if (!box) return;
    if (!PD) { box.innerHTML = '<div class="card">Memuat pendaftar…</div>'; return; }
    const base = kosongBase();
    let h = `<div class="actions" style="margin:0 0 10px"><button class="sm" onclick="copyLink('${base}/daftar.html')">Salin link pendaftaran</button><button class="sm sec" onclick="pdMuat()">⟳ Muat ulang</button></div>`;
    h += PD.pendaftar.length ? PD.pendaftar.map(kartu).join('') : '<div class="card mut">Belum ada pendaftar. Bagikan link pendaftaran ke calon penghuni.</div>';
    box.innerHTML = h;
  }

  /* ---- terbitkan tagihan ---- */
  const cari = id => PD.pendaftar.find(x => x.pendaftar_id === id);
  function hitung() {
    const t = $('#pdt').value, rent = +$('#pdh').value, dep = +$('#pdd').value || 0; if (!t || !rent) { $('#pdp').textContent = ''; return; }
    const [y, m, d] = t.split('-').map(Number), dim = new Date(y, m, 0).getDate();
    const hari = d === 1 ? dim : (dim - d + (PD.prorata_hari_masuk ? 1 : 0)), pr = Math.round(rent * hari / dim);
    $('#pdp').innerHTML = `Sewa ${d === 1 ? 'penuh' : hari + '/' + dim + ' hari'}: <b>${rp(pr)}</b> + deposit <b>${rp(dep)}</b> = total <b>${rp(pr + dep)}</b><br><span class="mut">Dibayar paling lambat ${PD.batas_jam} jam setelah tagihan terbit, kalau tidak kamar dilepas otomatis.</span>`;
  }
  window.pdTerbitDlg = function (id) {
    const p = cari(id); if (!p) return;
    const kamar = PD.kamar.filter(k => k.lokasi_id === p.lokasi_id);
    if (!kamar.length) return toast('Tidak ada kamar kosong di ' + p.lokasi);
    const t = p.tanggal_masuk < PD.hari_ini ? PD.hari_ini : p.tanggal_masuk, d = $('#dlg');
    d.innerHTML = `<h3 style="margin-top:0">Tagihan untuk ${esc(p.nama)}</h3><div class="mut" style="margin-bottom:8px">${esc(p.lokasi)} • ${esc(p.jenis_kelamin)}</div>
      <label>Kamar</label><select id="pdk" onchange="$('#pdh').value=this.selectedOptions[0].dataset.h;pdHit()">${kamar.map(k => `<option value="${esc(k.kamar_id)}" data-h="${k.harga_sewa}">${esc(k.nama)} (${rp(k.harga_sewa)})</option>`).join('')}</select>
      <label>Tanggal masuk</label><input id="pdt" type="date" value="${t}" min="${PD.hari_ini}" oninput="pdHit()">
      <label>Harga sewa per bulan (hasil kesepakatan)</label><input id="pdh" type="number" inputmode="numeric" value="${kamar[0].harga_sewa}" oninput="pdHit()">
      <label>Deposit (Rp, boleh 0)</label><input id="pdd" type="number" inputmode="numeric" value="${PD.deposit_umum[p.lokasi_id] || 0}" oninput="pdHit()">
      <div class="ok" id="pdp"></div>
      <div class="actions"><button onclick="pdTerbit('${id}')">Terbitkan tagihan</button><button class="sec" onclick="$('#dlg').close()">Batal</button></div>`;
    d.showModal(); hitung();
  };
  window.pdHit = hitung;
  window.pdTerbit = async function (id) {
    busyOn('Menerbitkan tagihan…');
    let r; try { r = await call('daftarTerbit', { pendaftar_id: id, kamar_id: $('#pdk').value, tanggal_masuk: $('#pdt').value, harga_sewa: $('#pdh').value, deposit: $('#pdd').value }); }
    catch (e) { busyOff(); return toast(e.message); }
    busyOff(); $('#dlg').close(); PD = null; await pdMuat();
    const p = cari(id); if (p) p.hasil = r;
    pdKirim(id, r);
  };
  function pesan(p, r) {
    return `Halo ${p.nama}, pendaftaran Anda di ${p.lokasi} sudah kami setujui 🙏\n\nKamar: ${r.kamar}\nTagihan pertama: ${rp(r.tagihan)} — ${r.keterangan}${r.deposit ? '\nDeposit: ' + rp(r.deposit) : ''}\nTotal: ${rp(r.total)}\n\nMohon dibayar paling lambat ${waktuId(r.batas)} lewat dashboard Anda (ketuk "Saya sudah bayar" lalu lampirkan bukti transfer):\n${r.link}\n\nLewat batas tersebut, kamar akan kami lepas kembali.`;
  }
  window.pdKirim = function (id, r) {
    const p = cari(id); if (!p) return;
    r = r || p.hasil;
    if (!r) { // dari kartu "kirim ulang": susun dari data tagihan yang ada
      if (!p.link) return toast('frontend_url belum diisi di sheet Pengaturan');
      r = { kamar: (PD.kamar.concat([]).find(k => k.kamar_id === p.kamar_id) || {}).nama || '', tagihan: p.sisa, keterangan: 'lihat dashboard', deposit: 0, total: p.sisa, batas: p.batas, link: p.link };
    }
    const hp = waNum(p.hp);
    const d = $('#dlg');
    d.innerHTML = `<h3 style="margin-top:0">Tagihan terbit ✅</h3><div class="ok">${esc(p.nama)} • ${esc(r.kamar)}<br>Total ${rp(r.total)} • bayar sebelum ${waktuId(r.batas)}</div>
      <p class="mut">Kirim pesan ini ke pendaftar lewat WhatsApp supaya dia bisa membuka dashboard dan membayar.</p>
      <div class="actions"><button onclick="bukaWA('${hp}', window.__pdPesan)">Kirim via WhatsApp</button><button class="sec" onclick="copyLink(window.__pdPesan)">Salin pesan</button><button class="sec" onclick="$('#dlg').close()">Tutup</button></div>`;
    window.__pdPesan = pesan(p, r);
    d.showModal();
  };
  window.pdTolak = async function (id) {
    const alasan = prompt('Alasan menolak (opsional, tidak dikirim ke pendaftar):', ''); if (alasan === null) return;
    busyOn('Menyimpan…'); try { await call('daftarTolak', { pendaftar_id: id, alasan }); } catch (e) { busyOff(); return toast(e.message); } busyOff();
    toast('Pendaftar ditolak'); pdMuat();
  };
  window.pdBatal = async function (id) {
    if (!confirm('Batalkan tagihan dan lepas kamar? Hanya bisa kalau belum ada pembayaran.')) return;
    busyOn('Membatalkan…'); try { await call('daftarBatal', { pendaftar_id: id }); } catch (e) { busyOff(); return toast(e.message); } busyOff();
    toast('Dibatalkan, kamar kembali kosong'); pdMuat(); try { loadAdmin(); } catch (e) {}
  };
  if (document.querySelector('.tabs')) drawAdmin(); // jika panel sudah tergambar sebelum skrip ini termuat
})();
