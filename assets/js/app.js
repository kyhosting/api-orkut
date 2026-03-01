document.addEventListener('DOMContentLoaded', async () => {
  const $ = (id) => document.getElementById(id)

  const menuToggle   = $('menu-toggle')
  const menuDropdown = $('menu-dropdown')
  const themeToggle  = $('theme-toggle')
  const bgToggle     = $('bg-toggle')
  const pageContent  = $('page-content')
  const tabsContainer= $('tabs')
  const apiList      = $('api-list')
  const paramForm    = $('paramForm')
  const submitBtn    = $('submitParamBtn')
  const modal        = $('apiResponseModal')
  const responseEl   = $('apiResponseContent')
  const loadingEl    = $('apiResponseLoading')
  const urlsSection  = document.querySelector('.copy-section')

  let apis = {}
  let settings = {}
  let currentEndpoint = ''
  // FIX: hapus 'const openingApi = null' yang tidak pernah dipakai

  // ── Particles ────────────────────────────────────────────────
  function createParticles() {
    const container = $('particles')
    if (!container) return
    const colors = ['#00f3ff', '#bc13fe', '#ff00ff', '#0077ff']
    for (let i = 0; i < 20; i++) {
      const p = document.createElement('div')
      p.className = 'particle'
      p.style.left = Math.random() * 100 + '%'
      p.style.animationDuration = (12 + Math.random() * 10) + 's'
      p.style.animationDelay = Math.random() * 8 + 's'
      const size = (1 + Math.random() * 2) + 'px'
      p.style.width = size
      p.style.height = size
      const color = colors[Math.floor(Math.random() * colors.length)]
      p.style.background = color
      p.style.boxShadow = `0 0 ${6 + Math.random() * 6}px ${color}`
      container.appendChild(p)
    }
  }

  // ── Syntax Highlight ─────────────────────────────────────────
  function syntaxHighlight(json) {
    return json.replace(
      /(\"(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*\"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
      (match) => {
        let cls = 'number'
        if (/^"/.test(match)) cls = /:$/.test(match) ? 'key' : 'string'
        else if (/true|false/.test(match)) cls = 'boolean'
        else if (/null/.test(match)) cls = 'null'
        const colors = { key:'#00f3ff', string:'#00ff88', number:'#ff00ff', boolean:'#bc13fe', null:'#ff6464' }
        return `<span style="color:${colors[cls]}">${match}</span>`
      }
    )
  }

  // ── Fetch & Render Response ──────────────────────────────────
  function fetchApi(endpoint) {
    const fullUrl = location.origin + endpoint
    if (urlsSection) urlsSection.classList.remove('d-none')
    const copyTextEl = $('copyEndpointText')
    if (copyTextEl) copyTextEl.textContent = fullUrl

    if (loadingEl) {
      loadingEl.classList.remove('d-none')
      // FIX: pakai requestAnimationFrame bukan offsetHeight trick
      requestAnimationFrame(() => {
        loadingEl.style.animation = 'rotate 0.6s linear infinite'
      })
    }
    if (responseEl) responseEl.classList.add('d-none')

    fetch(fullUrl)
      .then(async res => {
        if (loadingEl) loadingEl.classList.add('d-none')
        const type = res.headers.get('content-type') || ''

        if (type.includes('application/json')) {
          const json = await res.json()
          responseEl.innerHTML = `<pre>${syntaxHighlight(JSON.stringify(json, null, 2))}</pre>`
        } else if (type.startsWith('image/')) {
          const blob = await res.blob()
          responseEl.innerHTML = `<img src="${URL.createObjectURL(blob)}" style="width:100%;border-radius:12px">`
        } else if (type.startsWith('audio/') || type.startsWith('video/')) {
          const blob = await res.blob()
          const url  = URL.createObjectURL(blob)
          responseEl.innerHTML = type.startsWith('audio/')
            ? `<audio controls style="width:100%"><source src="${url}"></audio>`
            : `<video controls style="width:100%;border-radius:12px"><source src="${url}"></video>`
        } else {
          const text = await res.text()
          responseEl.innerHTML = `<pre>${text}</pre>`
        }
        responseEl.classList.remove('d-none')
        responseEl.style.animation = 'revealContent 0.3s ease-out'
      })
      .catch(err => {
        if (loadingEl) loadingEl.classList.add('d-none')
        responseEl.innerHTML = `<div style="color:#ff6464;padding:20px;text-align:center">
          <i class="fas fa-exclamation-triangle" style="font-size:2rem;margin-bottom:10px;display:block"></i>
          <p>${err.message}</p></div>`
        responseEl.classList.remove('d-none')
      })
  }

  // ── Render API Cards ─────────────────────────────────────────
  function renderApis(category) {
    if (!apiList) return
    apiList.innerHTML = ''
    let items = []
    if (category === 'ALL') {
      Object.keys(apis).forEach(cat => apis[cat].forEach(api => items.push({ ...api, category: cat })))
    } else if (apis[category]) {
      items = apis[category]
    }
    items.forEach((api, index) => {
      const card = document.createElement('div')
      card.className = 'api-card'
      card.style.animationDelay = `${index * 0.03}s`
      card.innerHTML = `
        <div class="api-info">
          <h3><span class="method-tag">GET</span> ${api.name}</h3>
          <p>${api.desc}</p>
        </div>
        <button class="play-button" data-endpoint="${api.path}" data-api="${api.name}" data-desc="${api.desc}">
          <i class="fas fa-bolt"></i> Try Now
        </button>`
      apiList.appendChild(card)
    })
  }

  // ── Loading screen ───────────────────────────────────────────
  function hideLoading() {
    const screen = $('loading-screen')
    if (screen) screen.style.display = 'none'
    if (pageContent) pageContent.style.display = 'block'
  }

  createParticles()

  // ── Load data ────────────────────────────────────────────────
  try {
    const [s, a] = await Promise.all([
      fetch('/set').then(r => r.json()),
      fetch('/endpoints').then(r => r.json())
    ])
    settings = s
    apis = a
    $('apiTitle').textContent = 'API KIKI OFFICIAL'
    $('navname').textContent  = 'API KIKI OFFICIAL'

    tabsContainer.innerHTML = ''
    const allTab = document.createElement('button')
    allTab.className = 'tab all-tab active'
    allTab.textContent = 'ALL'
    allTab.onclick = () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'))
      allTab.classList.add('active')
      renderApis('ALL')
    }
    tabsContainer.appendChild(allTab)

    Object.keys(apis).forEach(c => {
      const b = document.createElement('button')
      b.className = 'tab'
      b.textContent = c
      b.onclick = () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'))
        b.classList.add('active')
        renderApis(c)
      }
      tabsContainer.appendChild(b)
    })

    renderApis('ALL')
    hideLoading()
  } catch (e) {
    // FIX: tampilkan error ke user, bukan diam-diam
    hideLoading()
    if (apiList) {
      apiList.innerHTML = `<div style="text-align:center;padding:60px 20px;color:#ff6464">
        <i class="fas fa-exclamation-triangle" style="font-size:3rem;margin-bottom:16px;display:block"></i>
        <p style="font-size:1rem">Gagal memuat data endpoint.</p>
        <p style="font-size:0.85rem;color:#94a3b8;margin-top:8px">Pastikan server berjalan lalu refresh halaman.</p>
      </div>`
    }
  }

  // ── Click delegation (ripple + modal open) ───────────────────
  document.addEventListener('click', (e) => {
    // Ripple effect
    const rippleTarget = e.target.closest('.play-button, .tab, .menu-item, .menu-dots')
    if (rippleTarget) {
      const ripple = document.createElement('span')
      ripple.className = 'ripple'
      rippleTarget.appendChild(ripple)
      const rect = rippleTarget.getBoundingClientRect()
      const size = Math.max(rect.width, rect.height)
      ripple.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX-rect.left-size/2}px;top:${e.clientY-rect.top-size/2}px`
      setTimeout(() => ripple.remove(), 600)
    }

    // Open modal
    const btn = e.target.closest('.play-button')
    if (!btn) return

    currentEndpoint = btn.dataset.endpoint
    paramForm.innerHTML = ''
    submitBtn.classList.add('d-none')
    responseEl.classList.add('d-none')
    if (loadingEl) loadingEl.classList.add('d-none')
    if (urlsSection) urlsSection.classList.add('d-none')

    document.querySelector('.modal-header h5').textContent = btn.dataset.api
    $('desc').textContent = btn.dataset.desc

    // apikey field
    const mkInput = (name, placeholder) => {
      const wrap = document.createElement('div')
      wrap.className = 'input-wrapper'
      wrap.innerHTML = `<input name="${name}" placeholder="${placeholder}" required autocomplete="off">`
      return wrap
    }
    paramForm.appendChild(mkInput('apikey', 'API Key...'))

    if (currentEndpoint.includes('?')) {
      currentEndpoint.split('?')[1].split('&').forEach(p => {
        const k = p.split('=')[0]
        if (k && k !== 'apikey') {
          paramForm.appendChild(mkInput(k, k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g,' ') + '...'))
        }
      })
    }

    submitBtn.classList.remove('d-none')
    modal.classList.add('active')
    document.body.style.overflow = 'hidden'

    // Animate inputs
    paramForm.querySelectorAll('input').forEach((input, i) => {
      input.style.animation = `fadeInUp 0.2s ease-out ${i*0.05}s both`
    })
  })

  // ── Submit (FIX: validasi dulu, baru build URL) ───────────────
  submitBtn.onclick = (e) => {
    e.preventDefault()
    const inputs = [...paramForm.querySelectorAll('input')]

    // Validasi semua field dulu
    const invalids = inputs.filter(i => !i.value.trim())
    invalids.forEach(i => {
      i.style.borderColor = '#ff6464'
      i.style.animation = 'shake 0.3s ease'
      setTimeout(() => { i.style.borderColor = ''; i.style.animation = '' }, 400)
    })
    if (invalids.length) return // FIX: stop jika ada yang kosong

    // FIX: Build URL SETELAH validasi lolos — tidak ada field kosong masuk URL
    const base = currentEndpoint.split('?')[0]
    const query = inputs.map(i => `${i.name}=${encodeURIComponent(i.value.trim())}`).join('&')
    fetchApi(`${base}?${query}`)
  }

  // ── Modal close ──────────────────────────────────────────────
  const closeModal = () => {
    modal.classList.remove('active')
    document.body.style.overflow = ''
  }
  $('btn-close').onclick = closeModal
  modal.onclick = (e) => { if (e.target === modal) closeModal() }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('active')) closeModal() })

  // ── Menu dropdown ─────────────────────────────────────────────
  menuToggle.onclick = (e) => {
    e.stopPropagation()
    menuDropdown.classList.toggle('show')
    menuToggle.style.transform = menuDropdown.classList.contains('show') ? 'rotate(90deg)' : ''
  }
  document.onclick = () => {
    menuDropdown.classList.remove('show')
    menuToggle.style.transform = ''
  }

  // ── Copy URL ─────────────────────────────────────────────────
  const copyBtn = $('copyUrlBtn')
  if (copyBtn) {
    copyBtn.onclick = async () => {
      const text = $('copyEndpointText').textContent
      try {
        await navigator.clipboard.writeText(text)
        copyBtn.innerHTML = '<i class="fas fa-check"></i> Copied!'
        copyBtn.style.background = 'linear-gradient(135deg, #00ff88, #00cc6a)'
        setTimeout(() => {
          copyBtn.innerHTML = '<i class="fas fa-copy"></i> Copy URL'
          copyBtn.style.background = ''
        }, 1500)
      } catch (err) { console.error('Copy failed:', err) }
    }
  }

  // ── Theme toggle ─────────────────────────────────────────────
  themeToggle.onclick = (e) => {
    e.preventDefault()
    const isLight = document.body.classList.toggle('light-mode')
    document.body.classList.toggle('dark-mode', !isLight)
    themeToggle.innerHTML = isLight
      ? '<i class="fas fa-moon"></i> Dark Mode'
      : '<i class="fas fa-sun"></i> Light Mode'
    localStorage.setItem('theme', isLight ? 'light' : 'dark')
  }
  if (localStorage.getItem('theme') === 'light') {
    document.body.classList.add('light-mode')
    document.body.classList.remove('dark-mode')
    themeToggle.innerHTML = '<i class="fas fa-moon"></i> Dark Mode'
  }

  // ── Matrix rain (FIX: pakai requestAnimationFrame, reset drops saat resize) ──
  const canvas = document.getElementById('matrix-rain')
  if (canvas) {
    const ctx = canvas.getContext('2d')
    const fontSize = 16
    const characters = 'API KIKI OFFICIAL 01'.split('')
    let drops = []
    let rafId

    function initMatrix() {
      canvas.width  = window.innerWidth
      canvas.height = window.innerHeight
      const cols = Math.floor(canvas.width / fontSize)
      drops = Array.from({ length: cols }, () => 1)
    }

    function drawMatrix() {
      ctx.fillStyle = 'rgba(0,0,0,0.05)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = '#00f3ff'
      ctx.font = fontSize + 'px monospace'
      drops.forEach((y, i) => {
        ctx.fillText(characters[Math.floor(Math.random() * characters.length)], i * fontSize, y * fontSize)
        if (y * fontSize > canvas.height && Math.random() > 0.975) drops[i] = 0
        drops[i]++
      })
      rafId = requestAnimationFrame(drawMatrix) // FIX: rAF bukan setInterval
    }

    initMatrix()
    drawMatrix()

    // FIX: reset drops saat resize agar tidak out-of-bounds
    window.addEventListener('resize', () => {
      cancelAnimationFrame(rafId)
      initMatrix()
      drawMatrix()
    })

    // FIX: pause saat tab tidak aktif (hemat CPU)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelAnimationFrame(rafId)
      else drawMatrix()
    })
  }

  // ── Background changer ───────────────────────────────────────
  const animeBackgrounds = [
    '/images/backgrounds/ad90cf03-72ab-49c0-bd62-4770f7dd1cb6_1769435144624.jpeg',
    '/images/backgrounds/Killua_1769435144686.jpeg',
    '/images/backgrounds/14b9ab61-f212-4242-a1e0-1d2682f579ed_1769435144766.jpeg',
    '/images/backgrounds/5c59a929-1347-4266-80fb-2c7ec8a6c62a_1769435144794.jpeg',
    '/images/backgrounds/71eab528-6f80-4dd5-8c71-387ead50f804_1769435144824.jpeg',
    '/images/backgrounds/4d8dfe53-5814-4370-b5e8-5d733fa4fffd_1769435144858.jpeg',
    '/images/backgrounds/e1300d5b-6100-459a-a0ad-656a85f72da1_1769435144892.jpeg',
    '/images/backgrounds/9c1e3341-3283-4258-9e01-21135e63a9cc_1769435144928.jpeg',
    '/images/backgrounds/afab8b56-a960-4912-8d48-44ef9688e23d_1769435144967.jpeg',
    '/images/backgrounds/58440656-8bde-4994-95ae-50241b10dc70_1769435145004.jpeg',
    '/images/backgrounds/01d55509-de7c-4612-bac0-215f848c230c_1769435145044.jpeg',
    '/images/backgrounds/29fdc6eb-896c-4d5f-afba-a19f075216c0_1769435145082.jpeg',
    '/images/backgrounds/30321ee2-52b5-4971-8122-1f56f72ea4da_1769435145136.jpeg',
    '/images/backgrounds/e573aab2-8f18-476e-b33a-eba0e5ca24d6_1769435145241.jpeg',
    '/images/backgrounds/7e4bdcd1-d8b5-455f-a85f-5eca5eaeed95_(19)_1769435145284.jpeg',
    '/images/backgrounds/8c543a38-8aaf-42fd-b245-a7208d68191f_(9)_1769435145322.jpeg',
    '/images/backgrounds/7647f4f5ee20998fcaf4db4468f3a05e_1769435145370.jpg',
    '/images/backgrounds/f6a58964-2322-4a4c-8340-1f4feba7b2f7_(1)_1769435145406.jpeg',
    '/images/backgrounds/6adf8b31-ea5e-48b5-9176-7c4f69566230_1769435145441.jpeg',
    '/images/backgrounds/42109b3e-c266-4506-a749-25fe8e59bc4d_(1)_1769435145474.jpeg'
  ]

  // Preload backgrounds
  animeBackgrounds.forEach(url => { new Image().src = url })

  bgToggle.onclick = (e) => {
    e.preventDefault()
    const savedBg = localStorage.getItem('custom-bg')
    let nextIndex = 0
    if (savedBg) {
      const cur = animeBackgrounds.indexOf(savedBg)
      nextIndex = cur === -1 ? 0 : (cur + 1) % (animeBackgrounds.length + 1)
    }
    document.body.style.transition = 'opacity 0.25s'
    document.body.style.opacity = '0.8'
    setTimeout(() => {
      if (nextIndex === animeBackgrounds.length) {
        document.body.classList.remove('body-custom-bg')
        document.body.style.backgroundImage = ''
        localStorage.removeItem('custom-bg')
      } else {
        const bg = animeBackgrounds[nextIndex]
        document.body.classList.add('body-custom-bg')
        document.body.style.backgroundImage = `url('${bg}')`
        localStorage.setItem('custom-bg', bg)
      }
      document.body.style.opacity = '1'
    }, 150)
  }

  const savedBg = localStorage.getItem('custom-bg')
  if (savedBg) {
    document.body.classList.add('body-custom-bg')
    document.body.style.backgroundImage = `url('${savedBg}')`
  }
})
