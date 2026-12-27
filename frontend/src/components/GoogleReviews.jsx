export default function GoogleReviews({ businessName, address, reviewImages = [] }) {
  const placeId = import.meta.env.VITE_GOOGLE_PLACE_ID?.trim();
  const searchQuery = encodeURIComponent([businessName, address].filter(Boolean).join(', '));
  const listingUrl = placeId
    ? `https://www.google.com/maps/search/?api=1&query_place_id=${encodeURIComponent(placeId)}`
    : `https://www.google.com/maps/search/?api=1&query=${searchQuery}`;
  const reviewUrl = placeId
    ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`
    : listingUrl;

  return (
    <section className="landing-section google-reviews-section" aria-labelledby="google-reviews-title">
      <div className="landing-section-inner">
        <div className="google-reviews-header">
          <span className="google-reviews-eyebrow">Patient feedback</span>
          <h2 id="google-reviews-title">Google Reviews</h2>
          <p>Read patient feedback or share your experience on Google.</p>
        </div>
        <div className="google-reviews-actions">
          <a className="btn btn-primary" href={reviewUrl} target="_blank" rel="noopener noreferrer">
            Write a Google review
          </a>
        </div>
        {reviewImages.length > 0 && (
          <div className="google-review-gallery" aria-label="Patient Google review images">
            {reviewImages.map((image, index) => (
              <img
                key={image.publicId || image.url || index}
                src={image.url}
                alt={`Patient Google review ${index + 1}`}
                loading="lazy"
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
