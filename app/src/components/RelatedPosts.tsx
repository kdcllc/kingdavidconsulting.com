import { BLOG_HEADING, blogPostsByPath } from '../content/blogPosts';
import { PageSection } from '../pages/PageComponents';

const RelatedPosts = ({ path }: { path: string }) => {
  const posts = blogPostsByPath[path];
  if (!posts?.length) return null;

  return (
    <PageSection id="blog" kicker="Further reading" title={BLOG_HEADING}>
      <ul role="list" className="pillar-list">
        {posts.map((post) => (
          <li key={post.url}>
            <a href={post.url}>{post.title}</a>
          </li>
        ))}
      </ul>
    </PageSection>
  );
};

export default RelatedPosts;
