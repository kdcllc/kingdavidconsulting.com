const Footer = () => {
  return (
    <footer className="footer">
      <div className="container footer-layout">
        <div className="footer-brand">
          <div className="footer-logo-wrap">
            <img src="/images/logos/site-logo-small.png" alt="King David Consulting LLC" className="footer-logo" />
          </div>
          <div>
            <h2>King David Consulting LLC</h2>
            <p>AI strategy, data readiness, and practical modernization work for teams that need a clearer next step.</p>
          </div>
        </div>
      </div>
      <div className="container footer-bottom">
        <p>&copy; 2026 King David Consulting LLC. All rights reserved.</p>
      </div>
    </footer>
  );
};

export default Footer;
