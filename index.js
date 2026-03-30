 export default {
  async fetch(request, env) {
    const BLOG_URL = "https://www.reatrixshop.com/feeds/posts/default?alt=json&max-results=500";

    try {
      const response = await fetch(BLOG_URL);
      const data = await response.json();
      const entries = data.feed.entry || [];

      let gmcFeed = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>ReatrixShop Marketplace</title>
    <link>https://www.reatrixshop.com</link>
    <description>Digital Product Feed - Auto Variants</description>`;

      entries.forEach(entry => {
        const baseTitle = entry.title.$t;
        const link = entry.link.find(l => l.rel === 'alternate').href;
        const baseId = entry.id.$t.split('post-').pop();
        const content = entry.content ? entry.content.$t : "";
        const image = entry.media$thumbnail ? entry.media$thumbnail.url.replace(/\/s[0-9]+.*-c/, '/s1600') : "";

        // REGEX BARU: Lebih fleksibel menangkap array di dalam script
        const scriptRegex = /productStocks\s*=\s*(\[[\s\S]*?\])\s*;?/;
        const match = content.match(scriptRegex);
        
        if (match && match[1]) {
          try {
            // Membersihkan potensi trailing commas agar JSON.parse tidak error
            const cleanJson = match[1].replace(/,\s*\]/g, ']').replace(/,\s*\}/g, '}');
            const variants = JSON.parse(cleanJson);

            variants.forEach((v, index) => {
              // Ambil harga asli, hilangkan titik/koma jika ada string "50.000"
              let rawPrice = v.price.toString().replace(/[^0-9]/g, '');
              let rawDiscount = v.discountPrice ? v.discountPrice.toString().replace(/[^0-9]/g, '') : "0";
              
              const variantName = v.variant1 || `Pack ${index + 1}`;
              const priceGMC = `${rawPrice} IDR`;

              gmcFeed += `
    <item>
      <g:id>${baseId}-${index}</g:id>
      <g:title>${escapeXml(baseTitle)} - ${escapeXml(variantName)}</g:title>
      <g:link>${link}</g:link>
      <g:image_link>${image}</g:image_link>
      <g:price>${priceGMC}</g:price>
      ${rawDiscount > 0 && parseInt(rawDiscount) < parseInt(rawPrice) ? `<g:sale_price>${rawDiscount} IDR</g:sale_price>` : ''}
      <g:availability>in_stock</g:availability>
      <g:condition>new</g:condition>
      <g:brand>ReatrixShop</g:brand>
      <g:identifier_exists>no</g:identifier_exists>
      <g:item_group_id>${baseId}</g:item_group_id>
      <g:google_product_category>Software &gt; Video Game Software</g:google_product_category>
    </item>`;
            });
          } catch (e) {
            // Jika gagal parse, log secara silen atau tampilkan sebagai produk tunggal
          }
        }
      });

      gmcFeed += `
  </channel>
</rss>`;

      return new Response(gmcFeed, {
        headers: { "Content-Type": "application/xml;charset=UTF-8" }
      });

    } catch (e) {
      return new Response("Error: " + e.message, { status: 500 });
    }
  }
};

function escapeXml(unsafe) {
  return unsafe ? unsafe.replace(/[<>&'"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','\'':'&apos;','"':'&quot;'}[c])) : "";
}
