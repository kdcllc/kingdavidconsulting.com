const Footer = () => {
  return (
    <footer className="footer">
      <div className="container">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '12px' }}>
          <div style={{
            background: 'rgba(255, 255, 255, 0.1)',
            borderRadius: '8px',
            padding: '8px 16px',
            backdropFilter: 'blur(5px)'
          }}>
            <img src="/images/logos/site-logo-small.png" alt="King David Consulting LLC" style={{ height: '32px', width: 'auto', display: 'block' }} />
          </div>
        </div>
        <p>&copy; 2025 King David Consulting LLC. All rights reserved.</p>
        <p style={{ marginTop: '8px', fontSize: '0.9rem', display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <a href="https://tech.kingdavidconsulting.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-color)', textDecoration: 'none' }}>
            Tech Blog
          </a>
          <span style={{ color: 'var(--secondary-color)' }}>•</span>
          <a href="https://buymeacoffee.com/vyve0og" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-color)', textDecoration: 'none' }}>
            ☕ Support Us
          </a>
        </p>
      </div>
    </footer>
  );
};

export default Footer;
