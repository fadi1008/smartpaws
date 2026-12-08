"""Image URL utilities - Build complete URLs for image assets"""

from typing import Optional, List
from pathlib import Path


def build_image_url(relative_path: str, base_url: str = "http://localhost:8000") -> str:
    """
    Build complete image URL from relative path.
    
    Args:
        relative_path: Path like "/uploads/signalements/image.jpg" or just "image.jpg"
        base_url: Backend base URL (default: localhost:8000)
    
    Returns:
        Complete URL like "http://localhost:8000/uploads/signalements/image.jpg"
    
    Examples:
        >>> build_image_url("/uploads/signalements/img.jpg")
        'http://localhost:8000/uploads/signalements/img.jpg'
        
        >>> build_image_url("uploads/signalements/img.jpg")
        'http://localhost:8000/uploads/signalements/img.jpg'
    """
    # Remove leading slashes
    if relative_path.startswith('/'):
        relative_path = relative_path.lstrip('/')
    
    # Ensure base_url has no trailing slash
    base_url = base_url.rstrip('/')
    
    # Combine
    return f"{base_url}/{relative_path}"


def build_image_urls_list(image_urls: Optional[List[str]], base_url: str = "http://localhost:8000") -> Optional[List[str]]:
    """
    Convert list of relative URLs to absolute URLs.
    
    Args:
        image_urls: List of relative image paths
        base_url: Backend base URL
    
    Returns:
        List of complete image URLs
    
    Example:
        >>> build_image_urls_list(["/uploads/img1.jpg", "/uploads/img2.jpg"])
        ['http://localhost:8000/uploads/img1.jpg', 'http://localhost:8000/uploads/img2.jpg']
    """
    if not image_urls:
        return image_urls
    
    return [build_image_url(url, base_url) for url in image_urls if url]
