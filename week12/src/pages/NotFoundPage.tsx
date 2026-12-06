import { Link } from 'react-router-dom';

// 兜底页：path="*" 命中时渲染。
// 用 Link 返回，而不是 <a>：<a> 会整页刷新，把 TodoPage 里刚输入未提交的内容一起丢掉。
export default function NotFoundPage() {
  return (
    <section className="page">
      <h1>404</h1>
      <p className="sub">这个地址没有对应的页面，可能是路径写错了。</p>
      <Link className="cta" to="/">
        返回首页
      </Link>
    </section>
  );
}
